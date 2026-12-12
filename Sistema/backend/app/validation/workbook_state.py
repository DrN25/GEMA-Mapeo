"""Per-workbook first references; no policy, evaluation, SQL, or global mutable state."""
from dataclasses import dataclass, field
from .contracts import EvaluationContext


@dataclass
class WorkbookRuleState:
    codes: dict = field(default_factory=dict)
    coordinates: dict = field(default_factory=dict)

    def code_reference(self, cell, row_number):
        first_row = self.codes.setdefault(cell, row_number)
        return EvaluationContext({'cell': cell, 'row_number': row_number, 'first_row': first_row}, {})

    def coordinate_reference(self, cell, row_number, coordinates, decimals):
        key = tuple(round(value, decimals) for value in coordinates)
        previous_cell, first_row = self.coordinates.setdefault(key, (cell, row_number))
        return EvaluationContext({'cell': cell, 'previous_cell': previous_cell,
                                  'first_row': first_row, 'coordinates': coordinates}, {})
