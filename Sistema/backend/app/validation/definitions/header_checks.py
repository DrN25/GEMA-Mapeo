"""Scalar header/report checks with explicit legacy input preparation."""
from ..contracts import ReportRule

DIP_PARAMETERS = {'min': -90, 'max': 90, 'decimals': 2, 'allow_negative': True}
RMR_PARAMETERS = {'limit': 0, 'decimals': None, 'allow_negative': False}


def _dip():
    p = dict(DIP_PARAMETERS)
    message = (f"\u00c1ngulo del talud fuera del rango [{p['min']}, {p['max']}] grados. "
               'Valor actual de DIP_TALUD: {value}\u00b0.')
    return ReportRule('ERR_DIP_TALUD_RANGO', 'DIP_TALUD', message, 'report_range', p,
        enabled=True, category_code='CAT_DIP_TALUD_RANGO', columns=('DIP_TALUD',),
        observation_template=message)


def _rmr(edition, column):
    p = dict(RMR_PARAMETERS)
    message = f"El valor de RMR '{edition} no puede ser {p['limit']}."
    return ReportRule(f'ERR_RMR_{edition}_CERO', f"RMR '{edition}", message, 'report_at_most', p,
        enabled=True, scope=('backend',), operations=('excel_review',),
        category_code='CAT_RMR_CERO', columns=(column,), observation_template=message)


HEADER_CHECK_RULES = [_dip(), _rmr('76', "RMR  '76"), _rmr('89', "RMR '89")]
HEADER_CHECK_RULES_BY_CODE = {rule.code: rule for rule in HEADER_CHECK_RULES}

from ..engine import validate_definitions
validate_definitions(HEADER_CHECK_RULES)


def category_names(dip=None, rmr=None):
    dip = DIP_PARAMETERS if dip is None else dip
    rmr = RMR_PARAMETERS if rmr is None else rmr
    return {
        'CAT_DIP_TALUD_RANGO': f"\u00c1ngulo del talud fuera del rango [{dip['min']}, {dip['max']}] grados.",
        'CAT_RMR_CERO': f"El valor de RMR '76 / '89 no puede ser {rmr['limit']}.",
    }

HEADER_CATEGORY_NAMES = category_names()
