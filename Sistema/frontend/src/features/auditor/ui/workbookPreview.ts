import { read, utils as excelUtils } from 'xlsx';

export interface SimpleMappingField {
    key: string;
    label: string;
    canonicalHeader: string;
    synonyms: string[];
    required?: boolean;
}

export interface SimpleWorkbookPreview {
    sheets: string[];
    rowsBySheet: Record<string, string[][]>;
}

export interface ColumnMappingState {
    sheetName: string;
    headerRowIdx: number;
    rawHeaders: string[];
    headers: string[];
    mappings: Record<string, number>;
}

export function normalizeHeaderToken(raw: unknown): string {
    if (raw === null || raw === undefined) return '';
    return String(raw)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[\r\n]+/g, ' ')
        .replace(/[^A-Z0-9]+/g, ' ')
        .trim();
}

export async function readWorkbookHeaderPreview(
    file: File,
    maxRows = 15,
): Promise<SimpleWorkbookPreview> {
    const buffer = await file.arrayBuffer();
    const wb = read(buffer, { type: 'array', sheetRows: maxRows, cellDates: false, cellStyles: false });
    const rowsBySheet: Record<string, string[][]> = {};
    for (const sname of wb.SheetNames) {
        const ws = wb.Sheets[sname];
        if (!ws) continue;
        const rows = excelUtils.sheet_to_json<unknown[]>(ws, {
            header: 1,
            defval: '',
            blankrows: true,
        });
        rowsBySheet[sname] = rows.slice(0, maxRows).map((r) => (Array.isArray(r) ? r.map((v) => String(v ?? '').trim()) : []));
    }
    return { sheets: [...wb.SheetNames], rowsBySheet };
}

export function scoreSheetAndHeader(
    preview: SimpleWorkbookPreview,
    fields: SimpleMappingField[],
    preferredSheetPattern?: RegExp,
): { sheetName: string; headerRowIdx: number } {
    let bestScore = -1;
    let bestSheet = preview.sheets[0] || '';
    let bestRow = 0;

    for (const sname of preview.sheets) {
        const rows = preview.rowsBySheet[sname] || [];
        const nameBonus = preferredSheetPattern?.test(sname) ? 2 : 0;
        for (let rIdx = 0; rIdx < rows.length; rIdx += 1) {
            const normCells = new Set(rows[rIdx].map(normalizeHeaderToken).filter(Boolean));
            if (normCells.size < 2) continue;
            let score = nameBonus;
            for (const f of fields) {
                const toks = f.synonyms.map(normalizeHeaderToken);
                if (toks.some((t) => t && normCells.has(t))) {
                    score += f.required ? 3 : 1;
                }
            }
            if (score > bestScore) {
                bestScore = score;
                bestSheet = sname;
                bestRow = rIdx;
            }
        }
    }
    return { sheetName: bestSheet, headerRowIdx: bestRow };
}

export function buildMappingState(
    preview: SimpleWorkbookPreview,
    sheetName: string,
    fields: SimpleMappingField[],
    forcedHeaderRowIdx?: number,
): ColumnMappingState {
    const rows = preview.rowsBySheet[sheetName] || [];
    let headerRowIdx = forcedHeaderRowIdx ?? 0;
    if (forcedHeaderRowIdx === undefined) {
        let bestRowScore = -1;
        for (let rIdx = 0; rIdx < rows.length; rIdx += 1) {
            const normCells = new Set(rows[rIdx].map(normalizeHeaderToken).filter(Boolean));
            let score = 0;
            for (const f of fields) {
                const toks = f.synonyms.map(normalizeHeaderToken);
                if (toks.some((t) => t && normCells.has(t))) score += f.required ? 3 : 1;
            }
            if (score > bestRowScore) {
                bestRowScore = score;
                headerRowIdx = rIdx;
            }
        }
    }

    const rawHeaders = (rows[headerRowIdx] || []).map((v) => String(v ?? '').trim());
    const headers = rawHeaders.map((val, idx) =>
        val ? `${excelUtils.encode_col(idx)}: ${val}` : `${excelUtils.encode_col(idx)}: [Vacía]`,
    );

    const mappings: Record<string, number> = {};
    const used = new Set<number>();

    // Pasada 1: coincidencia exacta normalizada
    for (const f of fields) {
        const toks = f.synonyms.map(normalizeHeaderToken).filter(Boolean);
        const found = rawHeaders.findIndex((h, idx) => !used.has(idx) && toks.includes(normalizeHeaderToken(h)));
        if (found !== -1) {
            mappings[f.key] = found;
            used.add(found);
        }
    }

    // Pasada 2: coincidencia por inclusión segura (>= 4 caracteres)
    for (const f of fields) {
        if (mappings[f.key] !== undefined) continue;
        const toks = f.synonyms.map(normalizeHeaderToken).filter((t) => t.length >= 4);
        const found = rawHeaders.findIndex((h, idx) => {
            if (used.has(idx)) return false;
            const nh = normalizeHeaderToken(h);
            if (!nh) return false;
            return toks.some((t) => nh.includes(t) || (nh.length >= 4 && t.includes(nh)));
        });
        if (found !== -1) {
            mappings[f.key] = found;
            used.add(found);
        }
    }

    return { sheetName, headerRowIdx, rawHeaders, headers, mappings };
}

export function buildBackendColumnConfig(
    state: ColumnMappingState,
    fields: SimpleMappingField[],
): { sheet: string; header_row_idx: number; column_map: Record<string, string> } {
    const column_map: Record<string, string> = {};
    for (const f of fields) {
        const colIdx = state.mappings[f.key];
        if (colIdx !== undefined && colIdx >= 0) {
            column_map[String(colIdx)] = f.canonicalHeader;
        }
    }
    return {
        sheet: state.sheetName,
        header_row_idx: state.headerRowIdx,
        column_map,
    };
}
