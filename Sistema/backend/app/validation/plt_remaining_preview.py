"""Material and specimen checks, retaining the previous per-row alert order."""
from .plt_material_preview import evaluate_plt_material
from .plt_specimen_preview import evaluate_plt_specimen


def evaluate_plt_remaining(rows, header, catalog_ready, *, operation='plt_preview'):
    material = evaluate_plt_material(rows, header, catalog_ready, operation=operation)
    specimen = evaluate_plt_specimen([
        {**row['specimen'], '_raw_de': row['specimen']['raw_de']} for row in rows
    ], operation=operation)
    if material['ruleset_version'] != specimen['ruleset_version']:
        raise ValueError('Mixed material/specimen policy versions')
    issues = material['issues'] + specimen['issues']
    issues.sort(key=lambda issue: int(issue['fieldId'].rsplit('-', 1)[1]))
    return {**material, 'coverage': material['coverage'] + specimen['coverage'], 'issues': issues}
