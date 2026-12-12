"""Required fields and row-parent association; preserve existing consumer boundaries."""
from ..contracts import BoundaryRule
from .required_policy import REQUIRED_POLICY

BOUNDARY_RULES = [
    BoundaryRule(code='ERR_CELDA_PADRE_MISSING', field='CELDA_PADRE', message='La fila no tiene una celda de mapeo asociada en CELDA.',
        kind='boundary_parent', parameters={}, severity='CRITICA',
        enabled=True, scope=('backend',), operations=('excel_review',),
        category_code='CAT_CELDA_PADRE_MISSING', columns=('CELDA_PADRE',), observation_template='La fila no tiene una celda de mapeo asociada en CELDA.',
        consumer_messages={'excel': 'La fila no posee una estación de mapeo válida asociada.'}),
    BoundaryRule(code='ERR_CAMPO_OBLIGATORIO_VACIO', field='required', message="Campo obligatorio vacío: '{col_key}'.",
        kind='boundary_required', parameters=REQUIRED_POLICY, severity='VACIO',
        enabled=True, scope=('frontend', 'backend'), operations=('window_preview', 'window_save', 'import_save', 'excel_review'),
        category_code='CAT_CAMPO_OBLIGATORIO_VACIO', columns=(), observation_template="Campo obligatorio vacío: '{col_key}'.",
        consumer_messages={'window': "El campo '{label}' es obligatorio."}),
 ]
BOUNDARY_RULES_BY_CODE = {rule.code: rule for rule in BOUNDARY_RULES}

from ..engine import validate_definitions
validate_definitions(BOUNDARY_RULES)
