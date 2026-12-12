import json
from pathlib import Path
from app.validation.plt_material_context import resolve_ui_expected_k
from app.validation.plt_material_preview import evaluate_plt_material
F=json.loads((Path(__file__).parent/'fixtures'/'plt_ui_material_before_ssot.json').read_text(encoding='utf-8'))
def prepared(row):
    m={}
    for key in ('litologia_1','litologia_2','litologia_3','model2022'):
        v=row.get(key);m[key]={'text':str(v) if v is not None else '', 'falsy':not bool(v)}
    v=row.get('factor_conversion_k');m['factor_conversion_k']={'value':v,'display':str(v) if v is not None else ''}
    return {'material':m,'group_key':''}
def test_golden():
    for ready,name in ((False,'empty'),(True,'loaded')):
        for source,expected in zip(F['rows'],F[name]):
            row=prepared(source)
            assert resolve_ui_expected_k(row['material'],ready)==expected['expected']
            assert evaluate_plt_material([row],F['header'],ready)['issues']==expected['issues']
def test_header_and_range():
    row=prepared({'litologia_1':'BAD','litologia_2':'BAD','litologia_3':'BAD','factor_conversion_k':35})
    header={'lito_1':'BAD','lito_2':'BAD','lito_3':'BAD','cell_key':'A'}
    assert [i['ruleId'] for i in evaluate_plt_material([row],header,True)['issues']]==['PLT_FACTOR_K_RANGO']
    header['lito_1']='OTHER';row['group_key']='B';row['material']['factor_conversion_k']['value']=None
    assert not evaluate_plt_material([row],header,False)['issues']
    row['group_key']='';assert evaluate_plt_material([row],header,False)['issues'][0]['ruleId']=='PLT_LITOLOGIA_DISTINTA_MAPEO'

def test_ecmascript_trim_and_falsy():
    from app.validation.plt_material_context import token
    assert token({'text':'\ufeffLMT\ufeff','falsy':False})=='LMT'
    assert token({'text':'\u0085LMT\u0085','falsy':False})=='\u0085LMT\u0085'
    assert token({'text':'0','falsy':True})==''
    assert token({'text':'false','falsy':True})==''
    row=prepared({'litologia_1':'\ufeffLMT\ufeff','litologia_2':'LMT','litologia_3':'LMT_C'})
    assert resolve_ui_expected_k(row['material'],True)==16.83
    row['material']['litologia_2']['text']='\u0085LMT\u0085'
    assert resolve_ui_expected_k(row['material'],True) is None

def test_canonical_catalog_and_excel_differences():
    from app.core.catalogs import LITHOLOGY_FULL_CATALOG
    from app.validation.plt_lithology_context import resolve_expected_lithology
    catalog=json.loads((Path(__file__).parent/'fixtures'/'plt_ui_material_catalog.json').read_text(encoding='utf-8-sig'))
    assert catalog==LITHOLOGY_FULL_CATALOG
    assert resolve_ui_expected_k(prepared({'litologia_1':'GSK','litologia_2':'X'})['material'],True)==11.15
    assert resolve_expected_lithology('GSK','X','')[1] is None
    assert resolve_ui_expected_k(prepared({'model2022':'LMT_S2'})['material'],False)==14.84
    assert resolve_expected_lithology('','','')[1] is None
    assert resolve_expected_lithology('LMT','LMT','LMT_C')[1]==16.83

def test_parameters_and_activation(monkeypatch):
    from dataclasses import replace
    from app.validation.definitions.plt_material import PLT_MATERIAL_RULES_BY_CODE as rules
    assert all(r.enabled for r in rules.values())
    assert rules['PLT_FACTOR_K_RANGO'].severity=='CRITICA'
    assert rules['PLT_FACTOR_K_INCONGRUENTE'].severity=='ADVERTENCIA'
    row=prepared({'model2022':'LMT_C','factor_conversion_k':16.83})
    row['material']['factor_conversion_k']={'value':17.0,'display':'17'}
    assert evaluate_plt_material([row],None,True)['issues'][0]['ruleId']=='PLT_FACTOR_K_INCONGRUENTE'
    old=rules['PLT_FACTOR_K_RANGO']
    monkeypatch.setitem(rules,old.code,replace(old,parameters={'min':10,'max':15}))
    issue=evaluate_plt_material([row],None,True)['issues'][0]
    assert '[10, 15]' in issue['message']
    monkeypatch.setitem(rules,old.code,replace(old,enabled=False))
    assert not evaluate_plt_material([prepared({'factor_conversion_k':35})],None,True)['issues']

def test_match_tolerance_and_severity():
    row=prepared({'model2022':'ENDO','factor_conversion_k':9.87})
    assert not evaluate_plt_material([row],None,False)['issues']
    row['material']['factor_conversion_k']={'value':9.96,'display':'9.96'}
    assert not evaluate_plt_material([row],None,False)['issues']
    row['material']['factor_conversion_k']={'value':9.98,'display':'9.98'}
    issue=evaluate_plt_material([row],None,False)['issues'][0]
    assert (issue['ruleId'],issue['type'])==('PLT_FACTOR_K_INCONGRUENTE','ADVERTENCIA')

def test_generated_policy_and_legacy_aliases():
    import subprocess, sys
    from app.validation.plt_material_context import POLICY, MODEL_K, SHIFTED
    backend=Path(__file__).parents[1]
    subprocess.run([sys.executable,str(backend/'scripts'/'generate_plt_material_policy.py'),'--check'],check=True)
    assert MODEL_K=={'TBX':13.72,'LMT_C':16.83,'SKARN':11.15,'LMT_M':14.74,'LMT_S2':14.84,'LMT_S3':14.84,'LMT_S4':14.84,'LMT_MG':14.25,'MBC':11.78,'MZQ':12.29,'MZB_P':8.53,'ENDO':9.87}
    assert POLICY['migration_aliases']['SKARN']=={'lito1':'LMT','lito2':'GSK','lito3':'Varios','k':11.15}
    assert SHIFTED=={'GSK','PSK','MSK','ESK','MBC','MBL','EPG','EGT'}
