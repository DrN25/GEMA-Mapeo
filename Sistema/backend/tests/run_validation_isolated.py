r"""Run mapping/report regression tests with SQL access impossible.

Usage from Sistema/backend:
    .\.venv\Scripts\python.exe tests/run_validation_isolated.py

No application startup or .env loading. Test auth is a stub; this runner does
not test login/JWT. Only the explicitly selected mapping/report tests run.
"""
from pathlib import Path
import sys
import types
from sqlalchemy.orm import declarative_base

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))


def denied(*args,**kwargs):
    raise AssertionError('SQL access is forbidden in the isolated validation suite')


database=types.ModuleType('app.database')
database.Base=declarative_base()
database.SessionLocal=denied
database.get_db=denied
sys.modules['app.database']=database
auth=types.ModuleType('app.auth.dependencies')
auth.get_current_user=denied
auth.get_optional_current_user=lambda:None
auth.require_role=lambda roles:denied
sys.modules['app.auth.dependencies']=auth

if __name__=='__main__':
    import pytest
    tests=['test_plt_final_five.py','test_dormant_rule_descriptors.py','test_plt_ui_material_rules.py','test_plt_ui_specimen_rules.py','test_plt_ui_mapping_bounds.py','test_plt_ui_coordinate_duplicates.py','test_plt_ui_group_rules.py','test_plt_ui_identity_rules.py','test_plt_ui_observation_rules.py','test_plt_ui_load_rules.py','test_plt_ui_positive_rules.py','test_plt_ui_catalog_rules.py','test_plt_required_rules.py','test_plt_lithology_rules.py','test_plt_level_rules.py','test_plt_administrative_rules.py','test_plt_group_integrity_rules.py','test_plt_group_rules.py','test_plt_identity_rules.py','test_plt_strength_rules.py','test_plt_formula_rules.py','test_plt_geometry_rules.py','test_plt_positive_rules.py','test_plt_coordinate_rules.py','test_plt_load_rules.py','test_plt_catalog_rules.py','test_numeric_rules.py','test_boundary_rules.py','test_workbook_rules.py','test_cell_geometry_rules.py','test_geology_rules.py','test_header_checks.py','test_resistance_rules.py','test_spacing_rules.py','test_rqd_rules.py','test_structure_geometry_rules.py','test_structure_relations_rules.py','test_structure_catalog_rules.py','test_control_blast_rules.py','test_water_rules.py','test_rule_engine.py','test_validation_rules.py','test_validation_api.py','test_geology_profiles.py',
           'test_audit_helper.py','test_auditoria_excel_roles.py','test_excel_exporter.py']
    raise SystemExit(pytest.main([*[str(ROOT/'tests'/p) for p in tests],'-q',*sys.argv[1:]]))
