"""Prepare project/catalog context once; do not emit findings or correct input data."""
from app.core.catalogs import NORM_GROUP_MAP, LITHOLOGY_CLASSIFICATION, get_project_geology_config
from .definitions.geology_policy import RESOLUTION_POLICY
from .legacy_values import sanitize_value, get_row_val

def match_lito_column(catalog_val, input_val, intrusive_codes: set = None) -> bool:
    c_val = str(catalog_val or '').strip().upper()
    i_val = str(input_val or '').strip().upper()

    if c_val == '-' or c_val == '':
        return True

    options = [opt.strip() for opt in c_val.split('/')]
    for opt in options:
        if opt == 'VARIOS' or opt == 'CUALQUIERA':
            return i_val not in ['', '-', 'N/A', 'NONE']

        if opt in ('INTRUSIVO', 'INTRUSIVOS'):
            if intrusive_codes is not None:
                if i_val in intrusive_codes:
                    return True
            elif i_val in RESOLUTION_POLICY["fallback_intrusive_codes"]:
                return True

        if opt == i_val:
            return True

    return False

def normalize_geological_group(group_str):
    if not group_str:
        return ""

    val = str(group_str).strip().upper()
    val = val.replace("Á", "A").replace("É", "E").replace("Í", "I").replace("Ó", "O").replace("Ú", "U")

    if "EXOS" in val or "ALTERADA" in val:
        return "METAMORFICAS"
    if "SEDIMENT" in val:
        return "SEDIMENTARIOS"
    if "METAMORF" in val:
        return "METAMORFICAS"
    if "INTRUSIV" in val:
        return "INTRUSIVOS"
    if "BRECHA" in val:
        return "BRECHAS"
    if "ESDONS" in val or "ENDO" in val:
        return "ENDOSKARN"
    if "SKARN" in val or val == "SK":
        return "SKARN"

    return NORM_GROUP_MAP.get(val, val)

def prepare_geology(row_dict, project="ferrobamba"):
    l1 = sanitize_value(get_row_val(row_dict, "Lito 1"), str)
    l2 = sanitize_value(get_row_val(row_dict, "Lito 2"), str)
    l3 = sanitize_value(get_row_val(row_dict, "Lito 3"), str)
    u_lito = sanitize_value(get_row_val(row_dict, "Unidad Litologica"), str)

    l1_clean = l1.strip().upper() if l1 else ""
    l2_clean = l2.strip().upper() if l2 else ""
    l3_clean = l3.strip().upper() if l3 else ""

    # Si no hay ninguna litología ingresada, omitimos la validación por completo
    if not l1_clean and not l2_clean and (not l3_clean or l3_clean == "-"):
        return {"skip": True}

    # Configuración geológica declarativa del proyecto
    proj_cfg = get_project_geology_config(project)
    catalog = proj_cfg.get("catalog", LITHOLOGY_CLASSIFICATION)
    aliases = proj_cfg.get("aliases", {})
    intrusive_codes = proj_cfg.get("intrusive_codes", set())
    shifted_rocks = proj_cfg.get("shifted_rocks", set())
    default_endo_k = proj_cfg.get("default_endo_k", RESOLUTION_POLICY["fallback_endo_k"])
    overrides = proj_cfg.get("overrides", {})

    # Aplicar aliases declarativos (ej. SK -> SKARN, MZB/P -> MZB_P)
    l1_clean = aliases.get(l1_clean, l1_clean)
    l2_clean = aliases.get(l2_clean, l2_clean)
    l3_clean = aliases.get(l3_clean, l3_clean)
    u_lito_clean = aliases.get(u_lito.strip().upper(), u_lito.strip().upper()) if u_lito else ""

    group_input_norm = normalize_geological_group(u_lito_clean) if u_lito_clean else ""

    # Determinar si es Metamórfica o Endoskarn mediante roca en Lito 1 (desplazado) o Lito 2 (estándar)
    is_shifted = l1_clean in shifted_rocks

    if is_shifted:
        # Orden desplazado (ej. Lito1=MBL, Lito2=LMT_MG)
        eff_l2 = l1_clean
        eff_l3 = l2_clean
    else:
        # Orden estándar (ej. Lito2=GSK, Lito3=LMT_M)
        eff_l2 = l2_clean
        eff_l3 = l3_clean
        if "/" in eff_l3:
            eff_l3 = eff_l3.split("/")[-1].strip()

    eff_l3_search = "NR" if (not eff_l3 or eff_l3 == "-") else eff_l3

    # --- BÚSQUEDA DE LITOLOGÍA ---
    matched_row = None

    # 0. Overrides específicos del proyecto
    override_key = (l1_clean, l2_clean, l3_clean)
    if override_key in overrides:
        matched_row = overrides[override_key]
    else:
        override_key2 = (eff_l2, eff_l3)
        if override_key2 in overrides:
            matched_row = overrides[override_key2]

    # Caso especial: Endoskarn (EPG, EGT o grupo explícito ENDOSKARN con roca compatible)
    if not matched_row and (eff_l2 in RESOLUTION_POLICY["endo_rocks"] or (group_input_norm == "ENDOSKARN" and eff_l2 in shifted_rocks)):
        valid_endo_l1 = set(RESOLUTION_POLICY["endo_groups"])
        if is_shifted or l1_clean in valid_endo_l1 or l1_clean in intrusive_codes or not l1_clean:
            matched_row = {"grupo": "ENDOSKARN", "lito1": "INTRUSIVO", "lito2": eff_l2, "lito3": "-", "k": default_endo_k}

    if not matched_row and eff_l2:
        # 1. Buscar coincidencia exacta en lito2 y lito3
        for row in catalog:
            row_l3 = row["lito3"].upper()
            norm_row_l3 = "NR" if row_l3 in ["-", "NR", ""] else row_l3
            norm_search_l3 = "NR" if eff_l3_search in ["-", "NR", ""] else eff_l3_search
            if row["lito2"].upper() == eff_l2 and norm_row_l3 == norm_search_l3:
                matched_row = row
                break

        # 2. Si no hay coincidencia exacta, buscar con "VARIOS"
        if not matched_row:
            for row in catalog:
                if row["lito2"].upper() == eff_l2 and row["lito3"].upper() == "VARIOS":
                    matched_row = row
                    break

        # 3. Si no, buscar con "NR" o "-" fallback
        if not matched_row:
            for row in catalog:
                row_l3 = row["lito3"].upper()
                if row["lito2"].upper() == eff_l2 and row_l3 in ["NR", "-", ""]:
                    matched_row = row
                    break

    # --- VERIFICACIÓN RIGUROSA DE LA COMBINACIÓN ---
    is_valid_combination = False
    if matched_row is not None:
        if is_shifted:
            # En orden desplazado, Lito 1 (roca) y Lito 2 (subclase/alteración) deben calzar
            is_valid_combination = (l1_clean == matched_row["lito2"].upper() and
                                    match_lito_column(matched_row["lito3"], l2_clean, intrusive_codes))
        else:
            if l1_clean:
                if matched_row["grupo"] == "ENDOSKARN":
                    is_valid_combination = (l1_clean in set(RESOLUTION_POLICY["endo_groups"]) or
                                            l1_clean in intrusive_codes)
                else:
                    is_valid_combination = match_lito_column(matched_row["lito1"], l1_clean, intrusive_codes)
            else:
                is_valid_combination = True

    return {'skip': False, 'l1': l1, 'l2': l2, 'l3': l3, 'unit': u_lito,
            'group': group_input_norm, 'matched': matched_row, 'valid': is_valid_combination}
