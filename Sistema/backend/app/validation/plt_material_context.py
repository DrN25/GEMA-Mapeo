"""Historical UI-only material policy and projection of the canonical catalog."""
from app.core.catalogs import LITHOLOGY_FULL_CATALOG
from .plt_preview import UI_TRIM_CHARACTERS

# Explicit historical consumer policy; shared with generated frontend projection.
import json
from pathlib import Path
POLICY = json.loads((Path(__file__).parent / 'definitions' / 'plt_material_policy.json').read_text(encoding='utf-8'))
MODEL_K = {key: item['k'] for key, item in POLICY['migration_aliases'].items()}
MODEL_K['ENDO'] = POLICY['endo_k']
SHIFTED = frozenset(POLICY['shifted_codes'])

def token(value):
    if isinstance(value, dict):
        value = '' if value.get('falsy') else value.get('text', '')
    return str(value or '').strip(UI_TRIM_CHARACTERS).upper()

def resolve_ui_expected_k(row, catalog_ready=True):
    model = token(row.get('model2022'))
    if model in MODEL_K:
        return MODEL_K[model]
    if not catalog_ready:
        return None
    l1,l2,l3 = (token(row.get('litologia_'+str(i))) for i in (1,2,3))
    if not l1 and not l2:return None
    if l3 in ('','-','-1'):l3='NR'
    shifted = l1 in SHIFTED
    if shifted:l2,l3=l1,l2 or 'NR'
    elif '/' in l3:l3=l3.split('/')[-1].strip(UI_TRIM_CHARACTERS) or l3
    if l3 in ('','-'):l3='NR'
    exact, by23 = {},{}
    for item in LITHOLOGY_FULL_CATALOG:
        k=item.get('k')
        if not isinstance(k,(int,float)) or isinstance(k,bool):continue
        a,b,c=(token(item.get(key)) for key in ('lito1','lito2','lito3'))
        if c in ('','-'):c='NR'
        exact.setdefault((a,b,c),k);by23.setdefault((b,c),k)
    if not shifted and l1 and l2 and (l1,l2,l3) in exact:return exact[(l1,l2,l3)]
    for third in (l3,'VARIOS','NR'):
        if (l2,third) in by23:return by23[(l2,third)]
    return None
