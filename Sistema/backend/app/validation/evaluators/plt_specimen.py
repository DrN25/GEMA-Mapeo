"""Interface-specific gates, preserving the unrounded width and JS arithmetic."""
import math
from .plt_geometry import width_flag


def mean_width(row):
    w1, w2 = row['ancho_w1'], row['ancho_w2']
    return (w1 + w2) / 2 if w1 is not None and w2 is not None and w1 > 0 and w2 > 0 else None


def failures(rule, row):
    d, l, w = row['espesor_d'], row['longitud_l'], mean_width(row)
    return (d is not None and l is not None and d > 0 and l > 0 and l < d,
            d is not None and w is not None and d > 0 and width_flag(d, w, rule) == 'NO')


def geometry_invalid(rule, context):
    return any(failures(rule, context.row))


def calculated_diameter(row):
    return math.sqrt((4 * row['espesor_d'] * mean_width(row)) / math.pi)


def diameter_invalid(rule, context):
    row = context.row
    d, w, raw = row['espesor_d'], mean_width(row), row['_raw_de']
    return (raw is not None and d is not None and w is not None and d > 0 and w > 0
            and abs(raw - calculated_diameter(row)) > rule.parameters['tolerance'])
