"""Sample batch boundary combining individual identity and collection rules."""
from .plt_identity_preview import evaluate_plt_identity
from .plt_group_preview import evaluate_plt_groups
from .plt_remaining_preview import evaluate_plt_remaining
from .plt_mapping_preview import evaluate_plt_mapping
from .plt_coordinate_preview import evaluate_plt_coordinate_duplicates


def evaluate_plt_samples(rows,*,operation='plt_preview',mapping_header=None,catalog_ready=False):
    individual=evaluate_plt_identity(rows,operation=operation)
    groups=evaluate_plt_groups(rows,operation=operation)
    coordinates=evaluate_plt_coordinate_duplicates(rows,operation=operation)
    mapping=evaluate_plt_mapping(rows,mapping_header,operation=operation)
    remaining=evaluate_plt_remaining(rows,mapping_header,catalog_ready,operation=operation)
    if len({part['ruleset_version'] for part in (individual,groups,coordinates,mapping,remaining)})!=1:
        raise ValueError('Mixed sample policy versions')
    return {**individual,'coverage':individual['coverage']+groups['coverage']+coordinates['coverage']+mapping['coverage']+remaining['coverage'],
            'issues':individual['issues']+groups['issues']+coordinates['issues']+mapping['issues']+remaining['issues']}
