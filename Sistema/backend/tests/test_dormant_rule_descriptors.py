from dataclasses import FrozenInstanceError, replace

import pytest

from app.core import rules_plt
from app.validation import registry
from app.validation.definitions.dormant_rules import DORMANT_RULES, DORMANT_RULES_BY_CODE
from app.validation.engine import validate_definitions


def test_dormant_descriptors_match_existing_catalogs_and_remain_unmigrated():
    assert len(DORMANT_RULES_BY_CODE) == len(DORMANT_RULES) == 9
    for descriptor in DORMANT_RULES:
        catalog = registry if descriptor.catalog == 'main' else rules_plt
        legacy = catalog.RULES_REGISTRY[descriptor.code] if descriptor.catalog == 'main' else catalog.RULES_REGISTRY_PLT[descriptor.code]
        assert (legacy.category_code, tuple(legacy.columns), legacy.message_template) == (
            descriptor.category_code, descriptor.columns, descriptor.message_template)
        assert descriptor.code not in (registry.MIGRATED_RULES_BY_CODE if descriptor.catalog == 'main' else rules_plt.MIGRATED_RULES_PLT_BY_CODE)
        assert not descriptor.enabled
        assert descriptor.reason and descriptor.missing
        if descriptor.catalog == 'main':
            assert legacy.observation_template == (descriptor.observation_template or descriptor.message_template)
            assert legacy.recommendation_template == descriptor.recommendation_template
            assert descriptor.code in registry.INACTIVE
            assert not legacy.enabled


def test_dormant_descriptors_cannot_be_activated_or_registered_as_evaluators():
    for descriptor in DORMANT_RULES:
        with pytest.raises(FrozenInstanceError):
            descriptor.enabled = True
        with pytest.raises(ValueError):
            replace(descriptor, enabled=True)
        with pytest.raises(ValueError, match='Unknown evaluator'):
            validate_definitions((descriptor,))
    with pytest.raises(TypeError):
        DORMANT_RULES_BY_CODE['new'] = DORMANT_RULES[0]



def test_dormant_plt_cannot_be_activated_by_the_emission_bridge():
    from app.core.rules_plt import plt_rule_applies
    from app.validation.definitions.dormant_rules import DORMANT_RULES
    assert all(not plt_rule_applies(rule.code) for rule in DORMANT_RULES if rule.catalog=='plt')
