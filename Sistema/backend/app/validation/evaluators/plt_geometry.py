"""Prepared geometry predicates and derivation helpers shared by PLT Excel adapters."""
from ..contracts import EvaluationContext


def _rule(code):
    from ..definitions.plt_geometry import PLT_GEOMETRY_RULES_BY_CODE
    return PLT_GEOMETRY_RULES_BY_CODE[code]


def mean_width(w1, w2):
    rule = _rule('ERR_PLT_ANCHO_W_INCONGRUENTE')
    return round((w1 + w2) / 2.0, rule.parameters['mean_decimals'])


def length_flag(d, l):
    return 'SI' if l >= d else 'NO'


def width_flag(d, w, rule=None):
    rule = _rule('ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE') if rule is None else rule
    return 'SI' if rule.parameters['width_fraction'] * w < d < w else 'NO'


def width_limit(w):
    p = _rule('ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE').parameters
    return round(p['width_fraction'] * w, p['limit_decimals'])


def mean_invalid(rule, context):
    r = context.row
    return abs(r['actual'] - r['expected']) > r['tolerance']


def length_flag_invalid(rule, context):
    r = context.row
    return r['actual'] != length_flag(r['d'], r['l'])


def width_flag_invalid(rule, context):
    r = context.row
    return r['actual'] != width_flag(r['d'], r['w'], rule)


def _geometry_failures(rule, d_num, l_num, effective_w, valida_l_norm, valida_w_norm):
    fraction = rule.parameters['width_fraction']
    decimals = rule.parameters['limit_decimals']
    geom_failures = []
    if d_num is not None and l_num is not None:
        if l_num < d_num:
            geom_failures.append(f"L={l_num} cm < D={d_num} cm (dist. mín. < 0.5D)")
    elif valida_l_norm == "NO":
        geom_failures.append("Longitud L marcada como NO válida")

    if d_num is not None and effective_w is not None:
        if width_flag(d_num, effective_w, rule) == 'NO':
            geom_failures.append(
                f"D={d_num} cm fuera de ({fraction:g}*W={round(fraction * effective_w, decimals)}, W={effective_w} cm)"
            )
    elif valida_w_norm == "NO":
        geom_failures.append("Ancho W marcado como NO válido")
    return geom_failures


def geometry_failures(d, l, w, length, width):
    return _geometry_failures(_rule('WRN_PLT_GEOMETRIA_FUERA_NORMA'),d,l,w,length,width)


def geometry_invalid(rule, context):
    r = context.row
    return bool(_geometry_failures(rule,r['d'],r['l'],r['w'],r['length'],r['width']))


def plt_geometry_invalid(code, **values):
    from ..engine import evaluate
    return evaluate(_rule(code), EvaluationContext(values, {}))
