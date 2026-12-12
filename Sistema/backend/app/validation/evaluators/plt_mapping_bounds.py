"""Numeric predicates on prepared coordinates and a caller-selected mapping header."""
from math import floor, isfinite


def outside_plan(rule, context):
    value, low, high = (context.row[key] for key in ('value', 'minimum', 'maximum'))
    tolerance = rule.parameters['tolerance']
    return value < low - tolerance or value > high + tolerance


def elevation_distance(value, low, high, decimals):
    distance = max(0.0, low - value, value - high)
    scale = 10 ** decimals
    scaled = distance * scale
    if not isfinite(scaled):
        return scaled
    integer = floor(scaled)
    return (integer + (scaled - integer >= .5)) / scale


def elevation_critical(rule, context):
    return context.row['distance'] > rule.parameters['critical_min']


def elevation_warning(rule, context):
    distance = context.row['distance']
    return rule.parameters['warning_min'] <= distance <= rule.parameters['critical_min']
