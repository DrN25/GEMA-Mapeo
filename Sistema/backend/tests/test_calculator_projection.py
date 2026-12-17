import math
from app.calculator import calculate_geomechanics


def _make_row(dist: float):
    return {
        "fam": 1,
        "espac": 0.5,
        "nstr": 1,
        "alt": "F",
        "r1": None,
        "r2": None,
        "esp": 0.0,
        "cont": 1.5,
        "aber": 0.5,
        "rug": "R",
        "dist": dist,
    }


def test_wv5_northwest_projection_stays_inside_window():
    """Regresión WV5 (Campaña 2026): dx < 0 (azimut ~300°) debe proyectar dentro del tramo FROM->TO."""
    header = {
        "este_ini": 793262.579,
        "norte_ini": 8439641.227,
        "cota_ini": 3705.066,
        "este_fin": 793252.152,
        "norte_fin": 8439647.230,
        "cota_fin": 3704.522,
        "largo_m": 12.0,
    }
    dists = [1.5, 3.0, 3.6, 4.0, 5.4, 6.7, 7.0, 8.0, 9.0, 10.0]
    res = calculate_geomechanics(header, [_make_row(d) for d in dists], {})

    min_x, max_x = min(header["este_ini"], header["este_fin"]), max(header["este_ini"], header["este_fin"])
    min_y, max_y = min(header["norte_ini"], header["norte_fin"]), max(header["norte_ini"], header["norte_fin"])

    for r in res["rows"]:
        assert min_x - 0.05 <= r["wx"] <= max_x + 0.05
        assert min_y - 0.05 <= r["wy"] <= max_y + 0.05
        assert abs(math.degrees(r["teta"]) - 299.93) < 0.2

    # Estructura #1 (dist = 7.0 m) coincide con valores reales de BD (793256.51, 8439644.72, 3704.75)
    est1 = res["rows"][6]
    assert abs(est1["wx"] - 793256.51) < 0.05
    assert abs(est1["wy"] - 8439644.72) < 0.05
    assert abs(est1["wz"] - 3704.75) < 0.05


def test_all_four_quadrants_and_cardinal_axes():
    """Verifica proyección correcta en los 4 cuadrantes y ejes N/S/E/O."""
    cases = [
        (10.0, 10.0, 2.0, 45.0),
        (10.0, -10.0, -2.0, 135.0),
        (-10.0, -10.0, -2.0, 225.0),
        (-10.0, 10.0, 2.0, 315.0),
        (0.0, 10.0, 0.0, 0.0),
        (10.0, 0.0, 0.0, 90.0),
        (0.0, -10.0, 0.0, 180.0),
        (-10.0, 0.0, 0.0, 270.0),
    ]
    for dx, dy, dz, expected_deg in cases:
        header = {
            "este_ini": 100.0,
            "norte_ini": 200.0,
            "cota_ini": 3000.0,
            "este_fin": 100.0 + dx,
            "norte_fin": 200.0 + dy,
            "cota_fin": 3000.0 + dz,
            "largo_m": math.sqrt(dx * dx + dy * dy + dz * dz),
        }
        res = calculate_geomechanics(header, [_make_row(5.0)], {})
        row = res["rows"][0]
        assert abs(math.degrees(row["teta"]) - expected_deg) < 1e-6
        assert min(100.0, 100.0 + dx) - 1e-6 <= row["wx"] <= max(100.0, 100.0 + dx) + 1e-6
        assert min(200.0, 200.0 + dy) - 1e-6 <= row["wy"] <= max(200.0, 200.0 + dy) + 1e-6
        assert min(3000.0, 3000.0 + dz) - 1e-6 <= row["wz"] <= max(3000.0, 3000.0 + dz) + 1e-6
