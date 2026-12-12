"""Compatibility exports. Definitions and evaluators live in domain modules."""
from .contracts import RuleSpec as WindowRule
from .definitions.windows import WINDOW_RULES, JOINT_FIELDS, add

__all__ = ['WindowRule', 'WINDOW_RULES', 'JOINT_FIELDS', 'add']
