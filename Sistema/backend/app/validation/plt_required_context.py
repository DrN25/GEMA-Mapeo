"""Canonical mandatory-rule subjects with lazy derived facts and explicit consumer adapters."""
from functools import cached_property
from .plt_values import is_blank,sanitize_number
from .plt_text import _norm_str
from .evaluators.plt_geometry import mean_width
from .evaluators.plt_formulas import calculate_formula
from .evaluators.plt_strength import calculate_ucs

COMPACT_FIELD_MAP = {
    'celda_mapeo':'celda','codigo_muestra':'cod_muestra','litologia_1':'lito1','litologia_2':'lito2','litologia_3':'lito3',
    'este':'este','norte':'norte','elevacion':'cota','espesor_d':'d','longitud_l':'l','ancho_w1':'w1','ancho_w2':'w2',
    'ancho_w':'w','muestra_valida_long':'val_l','muestra_valida_ancho':'val_w','fuerza_p':'p',
    'direccion_rotura':'dir','tipo_fractura':'frac','diametro_equiv':'de','f':'f','is_mpa':'is','is50_mpa':'is50',
    'ucs_mpa':'ucs','resistencia_isrm':'isrm',
}


class RequiredSubject:
    def __init__(self,consumer,raw):
        self.consumer=consumer
        self.raw=dict(raw)
        self.facts={}
        self._numbers={}

    def value(self,field):
        key=field if self.consumer=='standard' else COMPACT_FIELD_MAP[field]
        return self.raw.get(key)

    def number(self,field):
        if field not in self._numbers:self._numbers[field]=sanitize_number(self.value(field))
        return self._numbers[field]

    @cached_property
    def calculated_w(self):
        w1,w2=self.number('ancho_w1'),self.number('ancho_w2')
        return mean_width(w1,w2) if w1 is not None and w2 is not None else None

    @cached_property
    def effective_w(self):
        raw=self.value('ancho_w')
        value=sanitize_number(raw) if not is_blank(raw) else None
        return value if value is not None else self.calculated_w

    @cached_property
    def calculated_de(self):
        d,w=self.number('espesor_d'),self.effective_w
        return calculate_formula('ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE',d=d,w=w).display if d is not None and w is not None and d*w>0 else None

    @cached_property
    def effective_de(self):
        value=self.number('diametro_equiv')
        return value if value is not None else self.calculated_de

    @cached_property
    def calculated_f(self):
        de=self.effective_de
        return calculate_formula('ERR_PLT_FACTOR_F_INCONGRUENTE',de=de).display if de is not None and de>0 else None

    @cached_property
    def effective_f(self):
        value=self.number('f')
        return value if value is not None else self.calculated_f

    @cached_property
    def calculated_is(self):
        p,de=self.number('fuerza_p'),self.effective_de
        return calculate_formula('ERR_PLT_IS_INCONGRUENTE',p=p,de=de).display if p is not None and de is not None and de>0 else None

    @cached_property
    def effective_is(self):
        value=self.number('is_mpa')
        return value if value is not None else self.calculated_is

    @cached_property
    def calculated_is50(self):
        value,f=self.effective_is,self.effective_f
        return calculate_formula('ERR_PLT_IS50_INCONGRUENTE',is_value=value,f=f).display if value is not None and f is not None else None

    @cached_property
    def effective_is50(self):
        value=self.number('is50_mpa')
        return value if value is not None else self.calculated_is50

    @cached_property
    def effective_k(self):
        value=self.number('factor_k') if self.consumer=='standard' else None
        return value if value is not None else self.facts.get('expected_k')

    @cached_property
    def calculated_ucs(self):
        value,k=self.effective_is50,self.effective_k
        return calculate_ucs(value,k) if value is not None and k is not None else None

    @cached_property
    def effective_ucs(self):
        value=self.number('ucs_mpa')
        return value if value is not None else self.calculated_ucs


def _cell_missing(subject,field):
    value=str(subject.value(field) or '').strip().upper()
    return is_blank(value) if subject.consumer=='standard' else not value


def _code_missing(subject,field):
    value=subject.value(field)
    return is_blank(value) if subject.consumer=='standard' else not value


MISSING_CHECKS = {
    'blank':lambda s,f:is_blank(s.value(f)),
    'normalized':lambda s,f:not _norm_str(s.value(f)),
    'normalized_blank':lambda s,f:is_blank(_norm_str(s.value(f))),
    'number':lambda s,f:s.number(f) is None,
    'cell':_cell_missing,'code':_code_missing,
}
ELIGIBILITY_CHECKS = {
    'always':lambda s:True,
    'resolved_lithology':lambda s:bool(s.facts.get('expected_type')) and all(_norm_str(s.value('litologia_'+str(n))) for n in (1,2,3)),
    'width_ready':lambda s:s.number('ancho_w1') is not None and s.number('ancho_w2') is not None,
    'length_ready':lambda s:s.number('espesor_d') is not None and s.number('longitud_l') is not None,
    'width_flag_ready':lambda s:s.number('espesor_d') is not None and s.effective_w is not None,
    'diameter_ready':lambda s:s.number('espesor_d') is not None and s.effective_w is not None and s.number('espesor_d')*s.effective_w>0,
    'factor_ready':lambda s:s.effective_de is not None and s.effective_de>0,
    'is_ready':lambda s:s.number('fuerza_p') is not None and s.effective_de is not None and s.effective_de>0,
    'is50_ready':lambda s:s.effective_is is not None and s.effective_f is not None,
    'ucs_ready':lambda s:s.effective_is50 is not None and s.effective_k is not None,
    'isrm_ready':lambda s:s.effective_ucs is not None,
}
