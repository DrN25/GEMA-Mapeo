"""One finite-number rule with declarative field groups and consumer wording."""
from ..contracts import BoundaryRule
from .numeric_policy import NUMERIC_POLICY

NUMERIC_RULE = BoundaryRule(
    code='ERR_VALOR_NUMERICO_INVALIDO',
    field='numeric',
    message='El campo debe ser un número finito.',
    kind='finite_number',
    severity='CRITICA',
    scope=('frontend', 'backend'),
    operations=('window_preview', 'window_save', 'import_save', 'excel_review'),
    category_code='CAT_WINDOW_CRITICA',
    columns=('numeric',),
    observation_template='Valor no numérico o no finito.',
    recommendation_template='El campo debe ser un número finito.',
    consumer_messages={'window': "'{label}' debe ser un número finito."},
    parameters=NUMERIC_POLICY, enabled=True,
)

from ..engine import validate_definitions
validate_definitions([NUMERIC_RULE])
