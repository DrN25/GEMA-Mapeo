"""Explicit evaluator dispatch. No dynamic imports or executable configuration."""
from .evaluators import plt_mapping_bounds, plt_specimen, plt_material
from math import isfinite
from numbers import Real
from .contracts import OPERATIONS, PLT_OPERATIONS
from .evaluators import scalar, relations, geomechanics, water, catalogs, structure_catalogs, structure_relations, structure_geometry, rqd, spacing, resistance, header_checks, geology, cell_geometry, workbook, boundary, numeric, plt_catalogs, plt_load, plt_coordinates, plt_positive, plt_geometry, plt_formulas, plt_strength, plt_identity, plt_groups, plt_group_integrity, plt_administrative, plt_level, plt_lithology, plt_required

EVALUATORS = {
    'plt_ui_geometry': plt_specimen.geometry_invalid,
    'plt_ui_diameter': plt_specimen.diameter_invalid,
    'plt_ui_lithology_mismatch': plt_material.lithology_mismatch,
    'plt_ui_k_range': plt_material.k_range,
    'plt_ui_k_match': plt_material.k_match,
    'plt_mapping_plan': plt_mapping_bounds.outside_plan,
    'plt_mapping_elevation_critical': plt_mapping_bounds.elevation_critical,
    'plt_mapping_elevation_warning': plt_mapping_bounds.elevation_warning,
    'plt_catalog': plt_catalogs.invalid_catalog,
    'plt_load': plt_load.load_failure,
    'plt_coordinate_range': plt_coordinates.outside_range,
    'plt_positive': plt_positive.invalid_positive,
    'plt_width_mean': plt_geometry.mean_invalid,
    'plt_length_flag': plt_geometry.length_flag_invalid,
    'plt_width_flag': plt_geometry.width_flag_invalid,
    'plt_geometry_warning': plt_geometry.geometry_invalid,
    'plt_formula': plt_formulas.formula_invalid,
    'plt_k_range': plt_strength.k_range,
    'plt_k_match': plt_strength.difference,
    'plt_ucs_match': plt_strength.difference,
    'plt_isrm_match': plt_strength.isrm_invalid,
    'plt_sample_letter': plt_identity.invalid_letter,
    'plt_sample_code': plt_identity.invalid_code,
    'plt_group_order': plt_groups.order_invalid,
    'plt_group_membership': plt_groups.membership_invalid,
    'plt_group_short': plt_groups.incomplete,
    'plt_group_long': plt_groups.excessive,
    'plt_group_duplicate': plt_groups.duplicate,
    'plt_group_coordinate_duplicate': plt_group_integrity.coordinates_duplicated,
    'plt_group_formula_error': plt_group_integrity.formula_group_invalid,
    'plt_campaign': plt_administrative.campaign_invalid,
    'plt_date_format': plt_administrative.date_format_invalid,
    'plt_level_non_numeric': plt_level.non_numeric,
    'plt_level_max': plt_level.above_maximum,
    'plt_lithology_member': plt_lithology.member_invalid,
    'plt_lithology_combination': plt_lithology.combination_invalid,
    'plt_lithology_type': plt_lithology.type_invalid,
    'plt_required': plt_required.required_missing,
    'finite_number': numeric.invalid_finite_number,
    'boundary_parent': boundary.parent_missing,
    'boundary_required': boundary.required_missing,
    'workbook_code': workbook.duplicate_code,
    'workbook_coordinates': workbook.duplicate_coordinates,
    'workbook_parent_dip': workbook.parent_dip,
    'cell_coordinate_range': cell_geometry.coordinate_range,
    'cell_segment': cell_geometry.segment,
    'cell_level': cell_geometry.level,
    'cell_length': cell_geometry.length,
    'geology_combination': geology.invalid_combination,
    'geology_unit': geology.incompatible_unit,
    'geology_strength_order': geology.invalid_strength_order,
    'geology_strength_k': geology.inconsistent_k,
    'report_range': header_checks.outside_range,
    'report_at_most': header_checks.at_most,
    'resistance_code': resistance.invalid_code,
    'resistance_range': resistance.outside_range,
    'resistance_intermediate': resistance.intermediate,
    'resistance_match': resistance.mismatch,
    'spacing_negative': spacing.negative,
    'spacing_zero': spacing.zero,
    'spacing_range': spacing.outside_range,
    'spacing_intermediate': spacing.intermediate,
    'spacing_match': spacing.mismatch,
    'rqd_percentage':rqd.excessive_percentage,
    'rqd_rating_warning':rqd.rating_warning,
    'rqd_rating_match':rqd.rating_mismatch,
    'structure_geometry_line':structure_geometry.outside_line,
    'structure_geometry_point':structure_geometry.different_from_point,
    'structure_negative':structure_relations.negative,
    'structure_thickness':structure_relations.thickness,
    'structure_aperture':structure_relations.aperture,
    'structure_dip':structure_relations.dip,
    'structure_integer':structure_relations.integer,
    'structure_distance':structure_relations.distance,
    'catalog_string': structure_catalogs.invalid_string,
    'catalog_alias': structure_catalogs.legacy_alias,
    'prepared_range': structure_catalogs.outside_prepared_range,
    'catalog_value': catalogs.invalid_value, 'catalog_scale': catalogs.outside_scale,
    'catalog_intermediate': catalogs.intermediate_value,
    'water_code': water.invalid_code, 'water_range': water.rating_range,
    'water_match': water.rating_mismatch, 'water_intermediate': water.intermediate_rating,
    'range': scalar.numeric_range, 'zero': scalar.zero, 'negative': scalar.negative,
    'max': scalar.maximum, 'integer': scalar.integer, 'length': relations.length,
    'zero_aperture': relations.zero_aperture, 'clean_filling': relations.clean_filling,
    'campaign_date': relations.campaign_date, 'jrc_profile': geomechanics.jrc_profile,
    'gsi_range': geomechanics.gsi_range,
}
_WATER_PARAMETERS = {'edition', 'min', 'max', 'allowed', 'rating_key'}
_RQD_PARAMETERS = {'max','rating_min','rating_max','discrete_targets','bands','final_rating','tolerance','discrete_campaigns','edition'}
_SPACING_PARAMETERS = {'min','max','allowed','bands','final_rating','mean_decimals',
                       'rating_decimals','display_decimals','boundary_epsilon','edition'}
_RESISTANCE_PARAMETERS = {'edition','ratings','min','max','tolerance','continuous_campaigns','rating_decimals'}
_REQUIRED_PARAMETERS = {'window_fields','window_vacant_exclusions','window_vacant_extra_fields',
                        'excel_structural_columns','excel_optional_columns','excel_negative_columns'}
_NUMERIC_PARAMETERS = {'window_header_fields','window_header_coercion_fields','window_joint_fields',
                       'window_joint_coercion_fields','excel_header_fields','excel_joint_fields'}
PARAMETERS = {
    'plt_ui_geometry': ({'width_fraction'},{'width_fraction'}),
    'plt_ui_diameter': ({'tolerance'},{'tolerance'}),
    'plt_ui_lithology_mismatch': (set(),set()),
    'plt_ui_k_range': ({'min','max'},{'min','max'}),
    'plt_ui_k_match': ({'tolerance'},{'tolerance'}),
    'plt_mapping_plan': ({'tolerance'},{'tolerance'}),
    **{kind: ({'warning_min','critical_min','distance_decimals','display_decimals'},{'warning_min','critical_min','distance_decimals','display_decimals'}) for kind in ('plt_mapping_elevation_critical','plt_mapping_elevation_warning')},
    'plt_required': ({'fields'},{'fields'}),
    'plt_lithology_member': ({'allow_intrusive'},{'allow_intrusive'}),
    'plt_lithology_combination': (set(),set()),
    'plt_lithology_type': (set(),set()),
    'plt_level_non_numeric': ({'range_min_digits','range_max_digits'},{'range_min_digits','range_max_digits'}),
    'plt_level_max': ({'max'},{'max'}),
    'plt_campaign': ({'min','max'},{'min','max'}),
    'plt_date_format': (set(),set()),
    'plt_group_coordinate_duplicate': ({'east_decimals','north_decimals','elevation_decimals'},{'east_decimals','north_decimals','elevation_decimals'}),
    'plt_group_formula_error': ({'markers','fields'},{'markers','fields'}),
    **{kind: ({'sequence'},{'sequence'}) for kind in ('plt_group_order','plt_group_short','plt_group_long','plt_group_membership')},
    'plt_group_duplicate': (set(),set()),
    'plt_sample_letter': ({'allowed'},{'allowed'}),
    'plt_sample_code': ({'comparison_by_operation'},{'comparison_by_operation'}),
    'plt_k_range': ({'min','max'},{'min','max'}),
    'plt_k_match': (set(),set()),
    'plt_ucs_match': ({'decimals'},{'decimals'}),
    'plt_isrm_match': ({'bands','display_decimals'},{'bands','display_decimals'}),
    'plt_formula': ({'calculation','decimals'},{'calculation','decimals','tolerance','exponent','reference_cm','de_display_decimals'}),
    'plt_width_mean': ({'mean_decimals'},{'mean_decimals'}),
    'plt_length_flag': (set(),set()),
    'plt_width_flag': ({'width_fraction','limit_decimals'},{'width_fraction','limit_decimals'}),
    'plt_geometry_warning': ({'width_fraction','limit_decimals'},{'width_fraction','limit_decimals'}),
    'plt_positive': ({'min'},{'min'}),
    'plt_coordinate_range': ({'min','max'},{'min','max'}),
    'plt_load': ({'warning_min','verification_min','mode'}, {'warning_min','verification_min','mode'}),
    'plt_catalog': ({'allowed'},{'allowed'}),
    'finite_number': (_NUMERIC_PARAMETERS,_NUMERIC_PARAMETERS),
    'boundary_parent': (set(),set()),
    'boundary_required': (_REQUIRED_PARAMETERS,_REQUIRED_PARAMETERS),
    'workbook_code': (set(),set()),
    'workbook_coordinates': ({'decimals'},{'decimals'}),
    'workbook_parent_dip': ({'tolerance'},{'tolerance'}),
    'cell_coordinate_range': ({'ranges'},{'ranges'}),
    'cell_segment': ({'min'},{'min'}),
    'cell_level': ({'tolerance','display_decimals'},{'tolerance','display_decimals'}),
    'cell_length': ({'tolerance','display_decimals'},{'tolerance','display_decimals'}),
    'geology_combination': (set(),set()),
    'geology_unit': (set(),set()),
    'geology_strength_order': ({'decimals'},{'decimals'}),
    'geology_strength_k': ({'decimals','tolerance'},{'decimals','tolerance'}),
    'report_range': ({'min','max','decimals','allow_negative'}, {'min','max','decimals','allow_negative'}),
    'report_at_most': ({'limit','decimals','allow_negative'}, {'limit','decimals','allow_negative'}),
    **{kind: (_RESISTANCE_PARAMETERS, _RESISTANCE_PARAMETERS) for kind in
       ('resistance_code','resistance_range','resistance_intermediate','resistance_match')},
    **{kind: (_SPACING_PARAMETERS, _SPACING_PARAMETERS) for kind in
       ('spacing_negative','spacing_zero','spacing_range','spacing_intermediate','spacing_match')},
    **{kind:(_RQD_PARAMETERS,_RQD_PARAMETERS) for kind in ('rqd_percentage','rqd_rating_warning','rqd_rating_match')},
    'structure_geometry_line':({'tolerance'},{'tolerance'}),
    'structure_geometry_point':({'tolerance'},{'tolerance'}),
    'structure_negative':({'ignore'},{'ignore'}),
    'structure_thickness':({'except_types'},{'except_types'}),
    'structure_aperture':({'except_types','scale'},{'except_types','scale'}),
    'structure_dip':({'min','max'},{'min','max'}),
    'structure_integer':(set(),set()),
    'structure_distance':({'ignore','tolerance'},{'ignore','tolerance'}),
    'catalog_string': ({'allowed','case','ignore'}, {'allowed','case','ignore'}),
    'catalog_alias': ({'allowed','case','ignore','alias','replacement'}, {'allowed','case','ignore','alias','replacement'}),
    'prepared_range': ({'min','max','ignore'}, {'min','max','ignore'}),
    'catalog_value': ({'allowed','ignore'}, {'allowed','ignore'}),
    'catalog_scale': ({'min','max','allowed','ignore'}, {'min','max','allowed','ignore'}),
    'catalog_intermediate': ({'min','max','allowed','ignore'}, {'min','max','allowed','ignore'}),
    'water_code': ({'edition'}, {'edition'}),
    **{kind: (_WATER_PARAMETERS, _WATER_PARAMETERS)
       for kind in ('water_range', 'water_match', 'water_intermediate')},
    'range': ({'min', 'max'}, {'min', 'max'}),
    'zero': (set(), set()), 'negative': (set(), set()), 'integer': (set(), set()),
    'max': ({'max'}, {'max'}), 'length': (set(), {'scale', 'except_types'}),
    'zero_aperture': (set(), set()), 'clean_filling': ({'codes'}, {'codes'}),
    'campaign_date': (set(), set()), 'jrc_profile': ({'min', 'bands'}, {'min', 'bands'}),
    'gsi_range': ({'max'}, {'max'}),
}

def _finite(value):
    return isinstance(value, Real) and not isinstance(value, bool) and isfinite(value)

def validate_definitions(rules):
    seen = set()
    for rule in rules:
        if not rule.code or rule.code in seen:
            raise ValueError(f'Duplicate or empty rule ID: {rule.code}')
        seen.add(rule.code)
        if rule.kind not in EVALUATORS:
            raise ValueError(f'Unknown evaluator: {rule.kind}')
        required, allowed = PARAMETERS[rule.kind]
        if not isinstance(rule.parameters, dict):
            raise ValueError(f'Parameters must be a mapping for {rule.code}')
        for key in ('min', 'max', 'scale', 'tolerance'):
            if key in rule.parameters and not _finite(rule.parameters[key]):
                raise ValueError(f'Invalid numeric parameter {key} for {rule.code}')
        if not isinstance(rule.enabled, bool):
            raise ValueError(f'Invalid enabled flag for {rule.code}')
        for key in ('codes', 'except_types'):
            values = rule.parameters.get(key)
            if key in rule.parameters and (not isinstance(values, (list, tuple))
                    or not all(isinstance(v, str) and v for v in values)):
                raise ValueError(f'Invalid code list {key} for {rule.code}')
        keys = set(rule.parameters)
        if not required <= keys or keys - allowed:
            raise ValueError(f'Invalid parameters for {rule.code}: {keys}')
        if not rule.operations or set(rule.operations) - set(OPERATIONS + PLT_OPERATIONS):
            raise ValueError(f'Invalid operations for {rule.code}')
        if not rule.scope or set(rule.scope) - {'frontend', 'backend'}:
            raise ValueError(f'Invalid scope for {rule.code}')
        if rule.severity not in ('CRITICA', 'ADVERTENCIA', 'VACIO'):
            raise ValueError(f'Invalid severity for {rule.code}')
        overrides = getattr(rule,'consumer_severities',{})
        if (not isinstance(overrides,dict) or set(overrides) - set(rule.operations)
                or any(value not in ('CRITICA','ADVERTENCIA','VACIO') for value in overrides.values())):
            raise ValueError(f'Invalid consumer severities for {rule.code}')
        if overrides and rule.kind not in ('plt_load','plt_sample_letter','plt_sample_code','plt_group_order','plt_group_duplicate','plt_group_membership','plt_group_coordinate_duplicate','plt_mapping_plan','plt_mapping_elevation_critical','plt_mapping_elevation_warning','plt_ui_geometry','plt_ui_diameter','plt_ui_lithology_mismatch','plt_ui_k_range','plt_ui_k_match'):
            raise ValueError(f'Consumer severities are not integrated for {rule.kind}')
        if rule.kind == 'plt_ui_geometry' and (not _finite(rule.parameters['width_fraction']) or not 0 < rule.parameters['width_fraction'] < 1):
            raise ValueError(f'Invalid PLT specimen width fraction for {rule.code}')
        if rule.kind in ('plt_ui_diameter','plt_ui_k_match') and rule.parameters['tolerance'] < 0:
            raise ValueError(f'Invalid PLT UI tolerance for {rule.code}')
        if rule.kind == 'plt_ui_k_range' and rule.parameters['min'] > rule.parameters['max']:
            raise ValueError(f'Invalid PLT UI K range for {rule.code}')
        if rule.kind == 'plt_mapping_plan' and rule.parameters['tolerance'] < 0:
            raise ValueError(f'Invalid PLT plan tolerance for {rule.code}')
        if rule.kind in ('plt_mapping_elevation_critical','plt_mapping_elevation_warning'):
            p=rule.parameters
            if (not all(_finite(p[key]) for key in ('warning_min','critical_min'))
                    or not 0 <= p['warning_min'] <= p['critical_min']
                    or any(isinstance(p[key],bool) or not isinstance(p[key],int) or not 0 <= p[key] <= 12 for key in ('distance_decimals','display_decimals'))):
                raise ValueError(f'Invalid PLT mapping elevation policy for {rule.code}')
        if rule.kind == 'plt_required':
            from .plt_required_context import MISSING_CHECKS,ELIGIBILITY_CHECKS,COMPACT_FIELD_MAP
            fields=rule.parameters['fields']
            if not isinstance(fields,dict) or not fields:
                raise ValueError(f'Invalid PLT required fields for {rule.code}')
            for field,plan in fields.items():
                if (not isinstance(field,str) or not field or not isinstance(plan,dict)
                        or set(plan)!={'column','required','missing','when'}):
                    raise ValueError(f'Invalid PLT required plan for {rule.code}')
                flags=plan['required']
                if (not isinstance(plan['column'],str) or not plan['column']
                        or not isinstance(flags,dict) or not flags or set(flags)-{'standard','compact'}
                        or any(not isinstance(value,bool) for value in flags.values())
                        or ('compact' in flags and field not in COMPACT_FIELD_MAP)
                        or not isinstance(plan['missing'],str) or plan['missing'] not in MISSING_CHECKS
                        or not isinstance(plan['when'],str) or plan['when'] not in ELIGIBILITY_CHECKS):
                    raise ValueError(f'Invalid PLT required policy for {rule.code}')
        if rule.kind == 'plt_lithology_member' and not isinstance(rule.parameters['allow_intrusive'],bool):
            raise ValueError(f'Invalid PLT intrusive policy for {rule.code}')
        if rule.kind == 'plt_level_non_numeric':
            p = rule.parameters
            if (any(isinstance(value,bool) or not isinstance(value,int) for value in p.values())
                    or not 1 <= p['range_min_digits'] <= p['range_max_digits'] <= 12):
                raise ValueError(f'Invalid PLT level range notation for {rule.code}')
        if rule.kind == 'plt_level_max' and rule.parameters['max'] < 0:
            raise ValueError(f'Invalid PLT level maximum for {rule.code}')
        if rule.kind == 'plt_campaign':
            if (any(isinstance(value,bool) or not isinstance(value,int) for value in rule.parameters.values())
                    or rule.parameters['min'] > rule.parameters['max']):
                raise ValueError(f'Invalid PLT campaign limits for {rule.code}')
        if rule.kind == 'plt_group_coordinate_duplicate':
            if any(isinstance(value,bool) or not isinstance(value,int) or not 0 <= value <= 12 for value in rule.parameters.values()):
                raise ValueError(f'Invalid PLT coordinate precision for {rule.code}')
        if rule.kind == 'plt_group_formula_error':
            markers,fields = rule.parameters['markers'],rule.parameters['fields']
            if (not isinstance(markers,(list,tuple)) or not markers
                    or any(not isinstance(value,str) or not value or value!=value.upper() for value in markers)
                    or len(markers)!=len(set(markers))):
                raise ValueError(f'Invalid PLT formula markers for {rule.code}')
            if (not isinstance(fields,dict) or not fields
                    or any(not isinstance(key,str) or not key or not isinstance(value,str) or not value for key,value in fields.items())):
                raise ValueError(f'Invalid PLT formula fields for {rule.code}')
        if rule.kind in ('plt_group_order','plt_group_short','plt_group_long','plt_group_membership'):
            values = rule.parameters['sequence']
            if (not isinstance(values,(list,tuple)) or not values
                    or any(not isinstance(value,str) or len(value)!=1 or not 'A' <= value <= 'Z' for value in values)
                    or len(values)!=len(set(values))):
                raise ValueError(f'Invalid PLT group sequence for {rule.code}')
        if rule.kind == 'plt_sample_code':
            comparisons = rule.parameters['comparison_by_operation']
            if (not isinstance(comparisons,dict) or set(comparisons) != set(rule.operations)
                    or any(value not in ('compatible','strict') for value in comparisons.values())):
                raise ValueError(f'Invalid sample code comparisons for {rule.code}')
        if rule.kind == 'plt_sample_letter':
            values = rule.parameters['allowed']
            if (not isinstance(values,(list,tuple)) or not values
                    or any(not isinstance(value,str) or len(value)!=1 or not 'A' <= value <= 'Z' for value in values)
                    or len(values) != len(set(values))):
                raise ValueError(f'Invalid PLT sample letters for {rule.code}')
        if rule.kind in ('plt_ucs_match','plt_isrm_match'):
            name = 'decimals' if rule.kind == 'plt_ucs_match' else 'display_decimals'
            value = rule.parameters[name]
            if isinstance(value,bool) or not isinstance(value,int) or not 0 <= value <= 12:
                raise ValueError(f'Invalid PLT strength precision for {rule.code}')
        if rule.kind == 'plt_isrm_match':
            bands = rule.parameters['bands']
            if not isinstance(bands,(list,tuple)) or not bands:
                raise ValueError(f'Invalid PLT ISRM bands for {rule.code}')
            codes = set()
            previous = None
            for index,band in enumerate(bands):
                if not isinstance(band,dict) or set(band) != {'indice','min_ucs','max_ucs','denominacion'}:
                    raise ValueError(f'Invalid PLT ISRM band for {rule.code}')
                lo,hi,code = band['min_ucs'],band['max_ucs'],band['indice']
                terminal = index == len(bands)-1
                if (not _finite(lo) or lo < 0 or (terminal and hi != float('inf'))
                        or (not terminal and not _finite(hi)) or not lo < hi
                        or (previous is not None and previous != lo)
                        or not isinstance(code,str) or not code or code in codes
                        or not isinstance(band['denominacion'],str) or not band['denominacion']):
                    raise ValueError(f'Invalid PLT ISRM band for {rule.code}')
                codes.add(code)
                previous = hi
        if rule.kind == 'plt_formula':
            p = rule.parameters
            extras = {'diameter':{'tolerance'},'factor':{'exponent','reference_cm','de_display_decimals'},'is':set(),'is50':set()}
            calculation = p['calculation']
            if not isinstance(calculation,str) or calculation not in extras or set(p) != {'calculation','decimals'} | extras[calculation]:
                raise ValueError(f'Invalid PLT formula parameters for {rule.code}')
            for name in ('decimals','de_display_decimals'):
                if name in p and (isinstance(p[name],bool) or not isinstance(p[name],int) or not 0 <= p[name] <= 12):
                    raise ValueError(f'Invalid PLT formula precision for {rule.code}')
            if calculation == 'diameter' and p['tolerance'] < 0:
                raise ValueError(f'Invalid PLT diameter tolerance for {rule.code}')
            if calculation == 'factor' and any(not _finite(p[name]) or p[name] <= 0 for name in ('exponent','reference_cm')):
                raise ValueError(f'Invalid PLT factor parameters for {rule.code}')
        if rule.kind in ('plt_width_flag','plt_geometry_warning'):
            fraction = rule.parameters['width_fraction']
            if not _finite(fraction) or not 0 < fraction < 1:
                raise ValueError(f'Invalid PLT width fraction for {rule.code}')
        for name in ('mean_decimals','limit_decimals'):
            if rule.kind in ('plt_width_mean','plt_width_flag','plt_geometry_warning') and name in rule.parameters:
                value = rule.parameters[name]
                if isinstance(value,bool) or not isinstance(value,int) or not 0 <= value <= 12:
                    raise ValueError(f'Invalid PLT precision for {rule.code}')
        if rule.kind == 'plt_positive' and rule.parameters['min'] < 0:
            raise ValueError(f'Invalid positive minimum for {rule.code}')
        if rule.kind == 'plt_load':
            p = rule.parameters
            if (not _finite(p['warning_min']) or not _finite(p['verification_min'])
                    or not 0 < p['warning_min'] < p['verification_min']
                    or p['mode'] not in ('precaution','verification','observation')):
                raise ValueError(f'Invalid PLT load policy for {rule.code}')
        if rule.kind == 'plt_catalog':
            values = rule.parameters['allowed']
            if (not isinstance(values,(list,tuple)) or not values
                    or any(not isinstance(v,str) or not v for v in values)
                    or len({v.upper() for v in values}) != len(values)):
                raise ValueError(f'Invalid PLT catalog for {rule.code}')
        if rule.kind in ('boundary_parent','boundary_required','finite_number'):
            messages = getattr(rule, 'consumer_messages', None)
            expected = {'excel'} if rule.kind == 'boundary_parent' else {'window'}
            if (not isinstance(messages,dict) or set(messages) != expected
                    or any(not isinstance(v,str) or not v for v in messages.values())):
                raise ValueError(f'Invalid boundary consumer messages for {rule.code}')
        if rule.kind == 'finite_number':
            for values in rule.parameters.values():
                if (not isinstance(values,(list,tuple)) or any(not isinstance(v,str) or not v for v in values)
                        or len(values) != len(set(values))):
                    raise ValueError(f'Invalid numeric field group for {rule.code}')
        if rule.kind == 'boundary_required':
            p = rule.parameters
            groups = p['window_fields']
            if not isinstance(groups,dict) or set(groups) != {'header','discontinuities','rmrGsi'}:
                raise ValueError(f'Invalid mandatory groups for {rule.code}')
            lists = [*groups.values(), *(p[key] for key in _REQUIRED_PARAMETERS if key != 'window_fields')]
            for values in lists:
                if (not isinstance(values,(list,tuple)) or any(not isinstance(v,str) or not v for v in values)
                        or len(values) != len(set(values))):
                    raise ValueError(f'Invalid mandatory field list for {rule.code}')
        if rule.kind == 'workbook_coordinates':
            value = rule.parameters['decimals']
            if not isinstance(value, int) or isinstance(value, bool) or value < 0:
                raise ValueError(f'Invalid coordinate key precision for {rule.code}')
        if rule.kind == 'workbook_parent_dip' and rule.parameters['tolerance'] < 0:
            raise ValueError(f'Invalid parent DIP tolerance for {rule.code}')
        if rule.kind == 'cell_coordinate_range':
            ranges = rule.parameters['ranges']
            if (not isinstance(ranges, dict) or not ranges or set(ranges) != set(rule.columns)
                    or any(not isinstance(pair, (list,tuple)) or len(pair) != 2
                           or not all(_finite(v) for v in pair) or pair[0] > pair[1]
                           for pair in ranges.values())):
                raise ValueError(f'Invalid cell coordinate ranges for {rule.code}')
        if rule.kind == 'cell_segment' and rule.parameters['min'] < 0:
            raise ValueError(f'Invalid minimum cell length for {rule.code}')
        if rule.kind in ('cell_level','cell_length'):
            p = rule.parameters
            if (p['tolerance'] < 0 or not isinstance(p['display_decimals'], int)
                    or isinstance(p['display_decimals'], bool) or p['display_decimals'] < 0):
                raise ValueError(f'Invalid cell comparison policy for {rule.code}')
        if rule.kind.startswith('geology_strength_'):
            p = rule.parameters
            if not isinstance(p['decimals'], int) or isinstance(p['decimals'], bool) or p['decimals'] < 0:
                raise ValueError(f'Invalid geology strength precision for {rule.code}')
            if rule.kind == 'geology_strength_k' and p['tolerance'] < 0:
                raise ValueError(f'Invalid geology strength tolerance for {rule.code}')
        if rule.kind in ('report_range', 'report_at_most'):
            p = rule.parameters
            if not isinstance(p['allow_negative'], bool):
                raise ValueError(f'Invalid negative/sentinel policy for {rule.code}')
            if p['decimals'] is not None and (not isinstance(p['decimals'], int) or isinstance(p['decimals'], bool) or p['decimals'] < 0):
                raise ValueError(f'Invalid precision for {rule.code}')
            if rule.kind == 'report_range' and p['min'] > p['max']:
                raise ValueError(f'Inverted report range for {rule.code}')
            if rule.kind == 'report_at_most' and not _finite(p['limit']):
                raise ValueError(f'Invalid report limit for {rule.code}')
        if rule.kind.startswith('resistance_'):
            p = rule.parameters
            if p['edition'] not in ('76','89') or p['min'] > p['max'] or p['tolerance'] < 0:
                raise ValueError(f'Invalid resistance limits for {rule.code}')
            if (not isinstance(p['ratings'], dict) or not p['ratings']
                    or any(not isinstance(k, str) or not k or k != k.upper()
                           or not _finite(v) or not p['min'] <= v <= p['max'] for k,v in p['ratings'].items())):
                raise ValueError(f'Invalid resistance catalog for {rule.code}')
            if (not isinstance(p['continuous_campaigns'], (list,tuple))
                    or any(not isinstance(y,int) or isinstance(y,bool) for y in p['continuous_campaigns'])):
                raise ValueError(f'Invalid resistance campaigns for {rule.code}')
            if not isinstance(p['rating_decimals'], int) or isinstance(p['rating_decimals'], bool) or p['rating_decimals'] < 0:
                raise ValueError(f'Invalid resistance precision for {rule.code}')
        if rule.kind.startswith('spacing_'):
            p = rule.parameters
            if p['edition'] not in ('76', '89') or p['min'] > p['max']:
                raise ValueError(f'Invalid spacing edition/range for {rule.code}')
            for key in ('mean_decimals', 'rating_decimals', 'display_decimals'):
                if not isinstance(p[key], int) or isinstance(p[key], bool) or p[key] < 0:
                    raise ValueError(f'Invalid spacing precision for {rule.code}')
            if not _finite(p['boundary_epsilon']) or p['boundary_epsilon'] < 0:
                raise ValueError(f'Invalid spacing epsilon for {rule.code}')
            values, bands = p['allowed'], p['bands']
            if (not isinstance(values, (list, tuple)) or not values
                    or any(not _finite(v) or not p['min'] <= v <= p['max'] or v % 1 != 0 for v in values)
                    or any(a >= b for a, b in zip(values, values[1:]))
                    or not _finite(p['final_rating']) or p['final_rating'] not in values):
                raise ValueError(f'Invalid spacing ratings for {rule.code}')
            if (not isinstance(bands, (list, tuple)) or not bands
                    or any(not isinstance(b, (list, tuple)) or len(b) != 2
                           or not _finite(b[0]) or b[0] <= 0
                           or not _finite(b[1]) or b[1] not in values for b in bands)
                    or any(a[0] >= b[0] for a, b in zip(bands, bands[1:]))):
                raise ValueError(f'Invalid spacing bands for {rule.code}')
        if rule.kind.startswith('rqd_'):
            p=rule.parameters
            if p['edition'] not in ('76','89'):
                raise ValueError(f'Invalid RQD edition for {rule.code}')
            if any(not _finite(p[key]) for key in ('rating_min','rating_max','final_rating')):
                raise ValueError(f'Invalid numeric RQD parameter for {rule.code}')
            if p['max']<=0 or p['rating_min']>p['rating_max'] or p['tolerance']<0:
                raise ValueError(f'Invalid RQD limits for {rule.code}')
            targets=p['discrete_targets'];bands=p['bands'];campaigns=p['discrete_campaigns']
            if (not isinstance(targets,(list,tuple)) or not targets
                    or any(not _finite(v) or not p['rating_min']<=v<=p['rating_max'] for v in targets)
                    or any(a>=b for a,b in zip(targets,targets[1:]))
                    or p['final_rating'] not in targets):
                raise ValueError(f'Invalid RQD targets for {rule.code}')
            if (not isinstance(bands,(list,tuple)) or not bands
                    or any(not isinstance(b,(list,tuple)) or len(b)!=2 or not _finite(b[0]) or b[1] not in targets for b in bands)
                    or any(not 0<b[0]<p['max'] for b in bands)
                    or any(a[0]>=b[0] for a,b in zip(bands,bands[1:]))):
                raise ValueError(f'Invalid RQD bands for {rule.code}')
            if not isinstance(campaigns,(list,tuple)) or any(not isinstance(y,int) or isinstance(y,bool) for y in campaigns):
                raise ValueError(f'Invalid RQD campaigns for {rule.code}')
        if rule.kind in ('structure_negative','structure_distance'):
            ignored=rule.parameters['ignore']
            if not isinstance(ignored,(list,tuple)) or any(not _finite(v) for v in ignored):
                raise ValueError(f'Invalid ignored values for {rule.code}')
        if rule.kind in ('structure_distance','structure_geometry_line','structure_geometry_point') and rule.parameters['tolerance']<0:
            raise ValueError(f'Negative distance tolerance for {rule.code}')
        if rule.kind=='structure_aperture' and rule.parameters['scale']<=0:
            raise ValueError(f'Invalid aperture scale for {rule.code}')
        if rule.kind=='structure_dip' and rule.parameters['min']>rule.parameters['max']:
            raise ValueError(f'Inverted DIP range for {rule.code}')
        if rule.kind in ('catalog_string','catalog_alias'):
            params = rule.parameters
            if params['case'] not in ('upper','lower'):
                raise ValueError(f'Invalid catalog case for {rule.code}')
            for key in ('allowed','ignore'):
                values = params[key]
                if (not isinstance(values,(list,tuple)) or (key=='allowed' and not values)
                        or any(not isinstance(v,str) or not v for v in values)):
                    raise ValueError(f'Invalid text catalog for {rule.code}')
            if rule.kind=='catalog_alias' and (not isinstance(params['alias'],str) or not params['alias']
                    or params['replacement'] not in params['allowed']):
                raise ValueError(f'Invalid catalog alias for {rule.code}')
        if rule.kind=='prepared_range':
            params = rule.parameters
            if (params['min'] > params['max'] or not isinstance(params['ignore'],(list,tuple))
                    or any(not _finite(v) for v in params['ignore'])):
                raise ValueError(f'Invalid prepared range for {rule.code}')
        if rule.kind in ('catalog_value','catalog_scale','catalog_intermediate'):
            params = rule.parameters
            for key in ('allowed', 'ignore'):
                values = params[key]
                if (not isinstance(values, (list, tuple))
                        or (key == 'allowed' and not values)
                        or any(not _finite(value) for value in values)):
                    raise ValueError(f'Invalid numeric catalog {key} for {rule.code}')
            if rule.kind != 'catalog_value' and (params['min'] > params['max']
                    or any(not params['min'] <= value <= params['max'] for value in params['allowed'])):
                raise ValueError(f'Invalid catalog scale for {rule.code}')
        if rule.kind.startswith('water_'):
            params = rule.parameters
            if params['edition'] not in ('76', '89'):
                raise ValueError(f'Invalid water edition for {rule.code}')
            if rule.kind != 'water_code':
                allowed = params['allowed']
                if (params['rating_key'] != 'r' + params['edition']
                        or not isinstance(allowed, (list, tuple)) or not allowed
                        or any(not _finite(value) for value in allowed)
                        or params['min'] > params['max']
                        or any(not params['min'] <= value <= params['max'] for value in allowed)):
                    raise ValueError(f'Invalid water scale for {rule.code}')
        if rule.kind in ('range','plt_coordinate_range','plt_k_range') and rule.parameters['min'] > rule.parameters['max']:
            raise ValueError(f'Inverted range for {rule.code}')
        if rule.kind == 'length' and rule.parameters.get('scale', 1) <= 0:
            raise ValueError(f'Invalid unit scale for {rule.code}')
        if rule.kind == 'jrc_profile':
            bands = rule.parameters['bands']
            if (not isinstance(bands, (list, tuple)) or not bands
                    or any(not isinstance(b, (list, tuple)) or len(b) != 2
                           or not all(_finite(v) for v in b) for b in bands)):
                raise ValueError(f'Invalid bands for {rule.code}')
            if (bands[0][0] <= rule.parameters['min']
                    or any(a[0] >= b[0] for a, b in zip(bands, bands[1:]))):
                raise ValueError(f'Invalid bands for {rule.code}')
    return rules

def evaluate(rule, context):
    try:
        evaluator = EVALUATORS[rule.kind]
    except KeyError:
        raise ValueError(f'Unknown evaluator: {rule.kind}') from None
    return evaluator(rule, context)
