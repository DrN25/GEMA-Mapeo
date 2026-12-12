"""Emission bridge for migrated group rules, preserving caller-specific report payloads."""


def record_group_issue(issues, rule, payload):
    from app.core.rules_plt import plt_rule_applies, get_plt_rule_severity
    if not plt_rule_applies(rule.code):return None
    severity = get_plt_rule_severity(rule)
    issues.append({**payload,'tipo_incidencia':severity,'rule_code':rule.code})
    return severity
