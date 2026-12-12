"""Pure contracts; new definitions are disabled until explicitly approved."""
from dataclasses import dataclass, field
from typing import Any, Mapping

OPERATIONS = ('window_preview', 'window_save', 'import_save', 'excel_review')
PLT_OPERATIONS = ('plt_preview', 'plt_save')

@dataclass(frozen=True)
class EvaluationContext:
    row: Mapping[str, Any]
    header: Mapping[str, Any]
    length: float | None = None
    year: int | None = None
    effective_gsi: float | None = None
    parent_coords: tuple[float, float, float, float, float, float] | None = None

@dataclass(frozen=True)
class RuleSpec:
    code: str
    field: str
    message: str
    kind: str
    parameters: dict = field(default_factory=dict)
    severity: str = 'CRITICA'
    scope: tuple = ('frontend', 'backend')
    operations: tuple = OPERATIONS
    enabled: bool = False

    def fails(self, row, header, length, year, effective_gsi):
        # Compatibility API: callers retain their existing subject selection.
        from .engine import evaluate
        return evaluate(self, EvaluationContext(row, header, length, year, effective_gsi))


@dataclass(frozen=True)
class ReportRule(RuleSpec):
    """Definition including legacy report and role-specific text projections."""
    category_code: str = ''
    columns: tuple = ()
    observation_template: str = ''
    recommendation_template: str = ''
    description: str = ''
    technical_formula: str = ''
    example_ok: str = ''
    example_error: str = ''
    tipo_mapeo: str = 'Mapeo de Celdas'


@dataclass(frozen=True)
class BoundaryRule(ReportRule):
    """Existing consumer-specific wording, without duplicating rule identity/policy."""
    consumer_messages: dict = field(default_factory=dict)


@dataclass(frozen=True)
class ConsumerRule(ReportRule):
    """Explicit operation severity exceptions; only adapters using severity_for consume these."""
    consumer_severities: dict = field(default_factory=dict)


def severity_for(rule,operation):
    return getattr(rule,'consumer_severities',{}).get(operation,rule.severity)
