"""Shared numeric thresholds used by structural validation."""
STRUCTURE_DISTANCE_TOLERANCE = 0.03
STRUCTURE_COORD_TOLERANCE = 0.30


def tolerance_text(value):
    """Keep approved two-decimal labels without hiding finer configured tolerances."""
    return f'{value:.2f}' if value*100 == round(value*100) else format(value,'.15g')
