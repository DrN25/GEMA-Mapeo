/**
 * test_plt_precision_and_diff.mjs
 * Verifica en Mapeo frontend:
 *  1. applyPltFormulas(..., { changedKeys }) preserva 4 decimales en filas sin edición mecánica.
 *  2. Edits sin relación mecánica (ej. observaciones / fecha_ensayo) no modifican is_mpa / is_50 / ucs.
 *  3. diffPltIrregularRows usa IDs estables para que eliminar fila #0 no dispare cambios falsos.
 *  4. windowFromServerResponse no inventa defaults falsos ('JN', 'AS-HM', 0 en GSI/UCS NULL).
 */
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(TESTS_DIR, '..', 'frontend');
const CACHE = path.join(TESTS_DIR, '.cache-plt-diff');

execSync(
  `npx tsc src\\utils\\geomecColumns.ts src\\utils\\windowTransform.ts src\\persistence\\mapeoSpecs.ts src\\persistence\\canonical.ts ` +
  `--module commonjs --outDir ${CACHE} --target es2022 --skipLibCheck --esModuleInterop --ignoreConfig --types react`,
  { cwd: FRONTEND, stdio: 'inherit' }
);

const require = createRequire(import.meta.url);
const gc = require(path.join(CACHE, 'utils', 'geomecColumns.js'));
const wt = require(path.join(CACHE, 'utils', 'windowTransform.js'));
const ms = require(path.join(CACHE, 'persistence', 'mapeoSpecs.js'));

function makePltRow(idx) {
  return {
    id: 5000 + idx,
    campana: '2026',
    fecha_ensayo: '2026-04-10',
    proyecto: 'Ferrobamba',
    sector_geotecnico: 'F5N',
    ejecutado_por: 'RM',
    zona_mapeo: 'Ferrobamba - F5N',
    nivel: '4000',
    celda_mapeo: 'AG5',
    muestra: String.fromCharCode(65 + (idx % 26)),
    codigo_muestra: `AG5-${idx + 1}`,
    litologia_1: 'MZB',
    litologia_2: 'MZB',
    litologia_3: '',
    tipo_litologico: 'INTRUSIVOS',
    este: 791000.123,
    norte: 8420000.456,
    elevacion: 4000.25,
    espesor_d: 4.2,
    longitud_l: 6.4,
    ancho_w1: 6.1,
    ancho_w2: 6.3,
    ancho_w: 6.2,
    muestra_valida_longitud: 'SI',
    muestra_valida_ancho: 'SI',
    fuerza_p: 19.5,
    direccion_rotura: 'Pa',
    tipo_fractura: 'M',
    diametro_equivalente: 5.7568,
    f: 1.0655,
    is_mpa: 5.8842 + idx * 0.0111,
    is_50: 6.2696,
    factor_conversion_k: 8.29,
    ucs: 51.975,
    resistencia_isrm: 'R4',
    denominacion_isrm: 'Resistente',
    tipo_ensayo: 'i',
    observaciones: 'Base',
  };
}

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log(`  ✓ ${name}`); };

test('1. Editing observaciones with changedKeys preserves 4-dec DB metrics & changes 1 field only', () => {
  const before = Array.from({ length: 12 }, (_, i) => makePltRow(i));
  const after = before.map((r, i) =>
    i === 0 ? gc.applyPltFormulas({ ...r, observaciones: 'Editada' }, { changedKeys: ['observaciones'] }) : r
  );
  assert.equal(after[0].diametro_equivalente, 5.7568);
  assert.equal(after[0].f, 1.0655);
  assert.equal(after[0].is_mpa, 5.8842);
  assert.equal(after[0].is_50, 6.2696);
  const diff = ms.diffPltIrregularRows(before, after);
  assert.equal(diff.modifiedRows, 1);
  assert.equal(diff.fieldsChanged, 1);
  assert.equal(diff.rowDeltas[0].changes[0].key, 'observaciones');
});

test('2. Deleting row #0 uses stable IDs so remaining rows show 0 spurious edits', () => {
  const before = Array.from({ length: 12 }, (_, i) => makePltRow(i));
  const after = before.slice(1);
  const diff = ms.diffPltIrregularRows(before, after);
  assert.equal(diff.deleted, 1);
  assert.equal(diff.added, 0);
  assert.equal(diff.modifiedRows, 0);
  assert.equal(diff.fieldsChanged, 0);
});

test('3. windowFromServerResponse preserves NULLs without inventing AS-HM, JN or 0 on GSI/UCS', () => {
  const srv = {
    codigo: 'TNULL',
    campania: 7,
    sector_geotecnico: 'F5N',
    este_ini: 791000,
    norte_ini: 8420000,
    cota_ini: 4000,
    este_fin: 791010,
    norte_fin: 8420000,
    cota_fin: 4000,
    dip_talud: null,
    discontinuidades: [
      { estructura_id: 99, fam: 1, dist: 1, tipo: null, dip: 45, dipdir: 120, r1: null, r2: null },
    ],
    rmr_input: null,
  };
  const win = wt.windowFromServerResponse(srv);
  assert.equal(win.header.alt_mapeo, '');
  assert.notEqual(win.header.alt_mapeo, 'AS-HM');
  assert.equal(win.header.dip_talud, undefined);
  assert.equal(win.header.gsi_visual, undefined);
  assert.equal(win.header.control_estructural, undefined);
  assert.equal(win.header.efectos_voladura, undefined);
  assert.equal(win.header.ucs_mpa, undefined);
  assert.equal(win.header.is50_mpa, undefined);
  assert.equal(win.joints[0].tipo_estructura, '-1');
  assert.notEqual(win.joints[0].tipo_estructura, 'JN');
});

console.log(`\n${passed} pruebas PLT/diff/NULL pasadas ✅`);
