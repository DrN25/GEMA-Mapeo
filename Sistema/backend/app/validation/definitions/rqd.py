"""RQD report definitions for Excel review."""
from copy import deepcopy
from ..contracts import ReportRule

RQD_PARAMETERS = {
    "max": 100, "rating_min": 3.0, "rating_max": 20.0,
    "discrete_targets": [3, 8, 13, 17, 20],
    "bands": [(25, 3), (50, 8), (75, 13), (90, 17)],
    "final_rating": 20, "tolerance": 0.2, "discrete_campaigns": [2021],
}

def _make(code, category, columns, kind, edition):
    p = deepcopy(RQD_PARAMETERS)
    p["edition"] = edition
    value = "{value}"
    pct = "{pct}"
    expected = "{expected}"
    if kind == "rqd_percentage":
        message = f"El porcentaje de RQD '{edition} ({value}%) no puede ser superior a {p['max']}%."
        observation, recommendation = message, ""
    elif kind == "rqd_rating_warning" and edition == "76":
        message = f"El puntaje de RQD '76 ({value}) no coincide con los valores del cat\u00e1logo: {p['discrete_targets']}."
        observation = f"El puntaje de RQD '76 ({value}) no coincide con los valores del cat\u00e1logo."
        recommendation = f"Valores del cat\u00e1logo: {p['discrete_targets']}."
    elif kind == "rqd_rating_warning":
        message = f"El puntaje de RQD '89 ({value}) est\u00e1 fuera de la escala [{p['rating_min']}, {p['rating_max']}]."
        observation, recommendation = message, ""
    else:
        observation = f"El puntaje de RQD '{edition} ({value}) no coincide con el porcentaje ({pct}%)."
        recommendation = (f"Debe ser {expected} (tolerancia \u00b1{p['tolerance']})." if edition == "76"
                          else f"Debe estar en el rango {expected}.")
        message = f"{observation} {recommendation}"
    return ReportRule(code=code, field=columns[0], message=message, kind=kind,
        parameters=p, severity="ADVERTENCIA" if code.startswith("WRN_") else "CRITICA",
        scope=("backend",), operations=("excel_review",), enabled=True,
        category_code=category, columns=tuple(columns), observation_template=observation,
        recommendation_template=recommendation)

RQD_RULES = [
    _make("WRN_RQD_VAL_76_VALOR_ALEJADO", "CAT_RQD_VAL_VALOR_ALEJADO", ["RQD - VALOR  '76"], "rqd_rating_warning", "76"),
    _make("WRN_RQD_VAL_89_VALOR_ALEJADO", "CAT_RQD_VAL_VALOR_ALEJADO", ["RQD - VALOR '89"], "rqd_rating_warning", "89"),
    _make("ERR_RQD_76_SUPERIOR_100", "CAT_RQD_SUPERIOR_100", ["RQD  '76"], "rqd_percentage", "76"),
    _make("ERR_RQD_89_SUPERIOR_100", "CAT_RQD_SUPERIOR_100", ["RQD '89"], "rqd_percentage", "89"),
    _make("ERR_RQD_76_INCONGRUENTE", "CAT_RQD_INCONGRUENTE", ["RQD - VALOR  '76", "RQD  '76"], "rqd_rating_match", "76"),
    _make("ERR_RQD_89_INCONGRUENTE", "CAT_RQD_INCONGRUENTE", ["RQD - VALOR '89", "RQD '89"], "rqd_rating_match", "89"),
]
RQD_RULES_BY_CODE = {rule.code: rule for rule in RQD_RULES}

def category_names(parameters=None):
    p = RQD_PARAMETERS if parameters is None else parameters
    return {
        "CAT_RQD_SUPERIOR_100": f"Porcentaje de RQD '76 / '89 no puede ser superior al {p['max']}%.",
        "CAT_RQD_INCONGRUENTE": "El puntaje de RQD '76 / '89 no coincide con el porcentaje.",
        "CAT_RQD_VAL_VALOR_ALEJADO": "El puntaje de RQD '76 / '89 no coincide con el cat\u00e1logo.",
    }
RQD_CATEGORY_NAMES = category_names()

from ..engine import validate_definitions
validate_definitions(RQD_RULES)
