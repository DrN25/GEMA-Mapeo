import json
import subprocess
from dataclasses import replace
from pathlib import Path
from app.validation import engine
from app.validation.evaluators import plt_specimen
from app.validation import plt_specimen_preview as preview


def test_ui_geometry_matches_captured_javascript(monkeypatch):
    fixture = json.loads((Path(__file__).parent / 'fixtures' / 'plt_ui_geometry_before_ssot.json').read_text(encoding='utf-8'))
    monkeypatch.setitem(engine.EVALUATORS, 'plt_ui_geometry', plt_specimen.geometry_invalid)
    monkeypatch.setitem(engine.EVALUATORS, 'plt_ui_diameter', plt_specimen.diameter_invalid)
    monkeypatch.setattr(preview, 'PLT_SPECIMEN_RULES', [replace(r, enabled=True) for r in preview.PLT_SPECIMEN_RULES])
    script = r"""const rows=JSON.parse(process.argv[1]);
const names=['espesor_d','longitud_l','ancho_w1','ancho_w2','_raw_de'];
console.log(JSON.stringify(rows.map(row=>Object.fromEntries(names.map(name=>{
  const v=row[name]; const text=String(v ?? '').trim();
  const n = v == null || text === '' || text === '-1' ? null : Number(v);
  return [name, {value: n !== null && Number.isFinite(n) ? n : null,
                 display: n !== null && Number.isFinite(n) ? String(n) : ''}];
})))))"""
    rows = json.loads(subprocess.check_output(['node', '-e', script, json.dumps(fixture['rows'])], text=True))
    assert preview.evaluate_plt_specimen(rows)['issues'] == fixture['alerts']


def test_fixed_matches_js_binary_rounding():
    assert preview._fixed(2.675, 2) == '2.67'
    assert preview._fixed(1.005, 2) == '1.00'
    assert preview._fixed(2.5, 0) == '3'


def test_shared_parameters_and_excel_divergences():
    from app.validation.contracts import EvaluationContext
    from app.validation.evaluators.plt_geometry import mean_width as excel_mean, width_flag
    from app.validation.definitions.plt_geometry import WIDTH_FRACTION
    from app.validation.definitions.plt_formulas import DIAMETER_TOLERANCE
    geometry, diameter = preview.PLT_SPECIMEN_RULES
    assert geometry.parameters['width_fraction'] == WIDTH_FRACTION
    assert diameter.parameters['tolerance'] == DIAMETER_TOLERANCE
    row = {'espesor_d': 1.2, 'longitud_l': 1.2, 'ancho_w1': 4.0004, 'ancho_w2': 4.0004, '_raw_de': 2.48}
    assert plt_specimen.mean_width(row) == 4.0004
    assert excel_mean(4.0004, 4.0004) == 4.0
    assert plt_specimen.geometry_invalid(geometry, EvaluationContext(row, {}))
    relaxed = replace(geometry, parameters={'width_fraction': 0.29})
    assert not plt_specimen.geometry_invalid(relaxed, EvaluationContext(row, {}))
    assert width_flag(1.2, 4.0, geometry) == 'NO'
    strict = replace(diameter, parameters={'tolerance': 0.0})
    generous = replace(diameter, parameters={'tolerance': 100.0})
    assert plt_specimen.diameter_invalid(strict, EvaluationContext(row, {}))
    assert not plt_specimen.diameter_invalid(generous, EvaluationContext(row, {}))


def test_extreme_width_and_fixed_overflow():
    row = {'espesor_d': 1.0, 'longitud_l': 1.0, 'ancho_w1': 1e308, 'ancho_w2': 1e308, '_raw_de': 1.0}
    assert plt_specimen.mean_width(row) == float('inf')
    assert preview._fixed(float('inf'), 2) == 'Infinity'
    assert plt_specimen.diameter_invalid(preview.PLT_SPECIMEN_RULES[1], __import__('app.validation.contracts', fromlist=['EvaluationContext']).EvaluationContext(row, {}))


def test_messages_follow_configured_parameters(monkeypatch):
    monkeypatch.setitem(engine.EVALUATORS, 'plt_ui_geometry', plt_specimen.geometry_invalid)
    monkeypatch.setitem(engine.EVALUATORS, 'plt_ui_diameter', plt_specimen.diameter_invalid)
    geometry, diameter = preview.PLT_SPECIMEN_RULES
    monkeypatch.setattr(preview, 'PLT_SPECIMEN_RULES', [replace(geometry, parameters={'width_fraction': .4}), replace(diameter, parameters={'tolerance': .01})])
    values = {'espesor_d': 1, 'longitud_l': 1, 'ancho_w1': 4, 'ancho_w2': 4, '_raw_de': 1}
    row = {k: {'value': v, 'display': str(v)} for k,v in values.items()}
    issues = preview.evaluate_plt_specimen([row])['issues']
    assert '0.4W < D < W' in issues[0]['message']
    assert '±0.01 cm' in issues[1]['message']
