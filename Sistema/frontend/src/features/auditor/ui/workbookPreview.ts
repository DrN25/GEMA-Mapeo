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

/**
 * Normaliza un encabezado conservando separación por espacios entre tokens.
 * Ej.: "Litología 1" -> "LITOLOGIA 1", "Is(50) (MPa)" -> "IS 50 MPA".
 */
export function normalizeHeaderToken(raw: unknown): string {
    if (raw === null || raw === undefined) return '';
    return String(raw)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/≥/g, ' MAYOR IGUAL ')
        .replace(/≤/g, ' MENOR IGUAL ')
        .replace(/[∑Σσς]/g, ' SUM ')
        .replace(/%/g, ' PCT ')
        .replace(/[\r\n]+/g, ' ')
        .replace(/[^A-Z0-9]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Normaliza un encabezado en forma compacta (sin espacios ni signos).
 * Permite equiparar "Lito 1", "Lito1", "LITO_1", "Lito-1" -> "LITO1".
 */
export function compactHeaderToken(raw: unknown): string {
    return normalizeHeaderToken(raw).replace(/\s+/g, '');
}

function digitSignature(normToken: string): string {
    return normToken.replace(/[^0-9]/g, '');
}

function hasSafeTokenInclusion(normHeader: string, normSyn: string): boolean {
    const compactH = normHeader.replace(/\s+/g, '');
    const compactS = normSyn.replace(/\s+/g, '');
    if (compactS.length < 4 || compactH.length < 4) return false;
    // Evita colisiones entre variantes numeradas (ej. LITO 1 vs LITO 2, W vs W1, IS vs IS50, RMR 76 vs RMR 89).
    if (digitSignature(normHeader) !== digitSignature(normSyn)) return false;
    if (` ${normHeader} `.includes(` ${normSyn} `)) return true;
    return compactH.includes(compactS) && compactS.length >= 5;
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
        rowsBySheet[sname] = rows
            .slice(0, maxRows)
            .map((r) => (Array.isArray(r) ? r.map((v) => String(v ?? '').trim()) : []));
    }
    return { sheets: [...wb.SheetNames], rowsBySheet };
}

function scoreRowCells(row: string[], fields: SimpleMappingField[]): number {
    const normCells = new Set<string>();
    const compactCells = new Set<string>();
    for (const cell of row) {
        const nt = normalizeHeaderToken(cell);
        if (nt) {
            normCells.add(nt);
            compactCells.add(nt.replace(/\s+/g, ''));
        }
    }
    if (normCells.size < 2) return 0;

    let score = 0;
    for (const f of fields) {
        const matched = f.synonyms.some((syn) => {
            const ns = normalizeHeaderToken(syn);
            if (!ns) return false;
            return normCells.has(ns) || compactCells.has(ns.replace(/\s+/g, ''));
        });
        if (matched) {
            score += f.required ? 3 : 1;
        }
    }
    return score;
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
            const rowScore = scoreRowCells(rows[rIdx], fields);
            if (rowScore === 0) continue;
            const total = rowScore + nameBonus;
            if (total > bestScore) {
                bestScore = total;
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
            const score = scoreRowCells(rows[rIdx], fields);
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

    const normHeaders = rawHeaders.map(normalizeHeaderToken);
    const compactHeaders = normHeaders.map((nt) => nt.replace(/\s+/g, ''));

    const mappings: Record<string, number> = {};
    const used = new Set<number>();

    // Pasada 1: coincidencia exacta normalizada (con espacios)
    for (const f of fields) {
        const toks = new Set(f.synonyms.map(normalizeHeaderToken).filter(Boolean));
        const found = normHeaders.findIndex((nh, idx) => !used.has(idx) && nh !== '' && toks.has(nh));
        if (found !== -1) {
            mappings[f.key] = found;
            used.add(found);
        }
    }

    // Pasada 2: coincidencia exacta compacta (sin espacios ni signos: Lito 1 == Lito1 == LITO_1)
    for (const f of fields) {
        if (mappings[f.key] !== undefined) continue;
        const compactToks = new Set(f.synonyms.map(compactHeaderToken).filter(Boolean));
        const found = compactHeaders.findIndex(
            (ch, idx) => !used.has(idx) && ch !== '' && compactToks.has(ch),
        );
        if (found !== -1) {
            mappings[f.key] = found;
            used.add(found);
        }
    }

    // Pasada 3: coincidencia por inclusión segura por tokens y misma firma numérica
    for (const f of fields) {
        if (mappings[f.key] !== undefined) continue;
        const normSyns = f.synonyms.map(normalizeHeaderToken).filter(Boolean);
        const found = normHeaders.findIndex((nh, idx) => {
            if (used.has(idx) || !nh) return false;
            return normSyns.some((ns) => hasSafeTokenInclusion(nh, ns));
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
