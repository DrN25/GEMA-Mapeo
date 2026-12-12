"""Read-only partial PLT validation: explicit coverage, shared predicates, no SQL or corrections."""
from .contracts import EvaluationContext
from .engine import evaluate
from .definitions.plt_catalogs import PLT_CATALOG_RULES_BY_CODE,PLT_CATALOG_UI,options_text
from .service import ruleset_version

# ECMAScript trim: Python's default strip also removes U+0085/U+001C..1F,
# which the existing interface regards as invalid catalog content.
UI_TRIM_CHARACTERS = ('\t\n\v\f\r \u00a0\u1680'
                      + ''.join(chr(n) for n in range(0x2000,0x200b))
                      + '\u2028\u2029\u202f\u205f\u3000\ufeff')


def ui_options(rule,binding):
    labels=binding['labels']
    return options_text([option+(f" ({labels[option]})" if option in labels else '')
                         for option in rule.parameters['allowed']])


def evaluate_plt_catalogs(rows,*,operation='plt_preview'):
    if operation not in ('plt_preview','plt_save'):
        raise ValueError('Unsupported PLT operation')
    issues=[]
    for index,row in enumerate(rows):
        for code,binding in PLT_CATALOG_UI.items():
            rule=PLT_CATALOG_RULES_BY_CODE[code]
            if not rule.enabled or 'frontend' not in rule.scope or operation not in rule.operations:
                continue
            # The UI sends trimmed strings. Unlike Excel _norm_str, this boundary
            # deliberately does NOT remove accents or interpret sentinel strings.
            value=(row.get(rule.field) or '').strip(UI_TRIM_CHARACTERS)
            if not evaluate(rule,EvaluationContext({'normalized_value':value.upper()},{})):
                continue
            issues.append({'fieldId':f'plt-{rule.field}-{index}','type':rule.severity,
                'ruleId':binding['id'],'section':'ENSAYOS PLT IRREGULARES',
                'message':binding['message'].format(row=index+1,value=value,options=ui_options(rule,binding))})
    return {'status':'complete','coverage':list(b['id'] for b in PLT_CATALOG_UI.values()),
            'row_count':len(rows),'issues':issues,'ruleset_version':ruleset_version()}


def plt_catalog_data():
    return {'schema_version':'1','ruleset_version':ruleset_version(),'rules':[
        {'id':binding['id'],'source_id':code,'field':rule.field,'severity':rule.severity,
         'enabled':rule.enabled,'scope':list(rule.scope),'operations':list(rule.operations),
         'parameters':{'allowed':list(rule.parameters['allowed'])},'description':binding['noun']+' debe ser '+ui_options(rule,binding)+'.'}
        for code,binding in PLT_CATALOG_UI.items() for rule in [PLT_CATALOG_RULES_BY_CODE[code]]]}
