"""Tests de la función pura de cobro: horas completas + bloques de 15 min iniciados, con gracia."""
import json
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from app.services.cobro_service import TZ_COLOMBIA, ParametrosCobro, TarifaCobro, calcular_cobro

CARRO = TarifaCobro(valor_hora=Decimal(4000), valor_bloque=Decimal(1000))
MOTO = TarifaCobro(valor_hora=Decimal(2000), valor_bloque=Decimal(500))
PARAMS = ParametrosCobro(gracia_minutos=5)
ENTRADA = datetime(2026, 11, 23, 10, 0, tzinfo=TZ_COLOMBIA)


def cobro(minutos: float, tarifa: TarifaCobro = CARRO, params: ParametrosCobro = PARAMS):
    return calcular_cobro(ENTRADA, ENTRADA + timedelta(minutes=minutos), tarifa, params)


@pytest.mark.parametrize("minutos", [0, 1, 5])
def test_dentro_de_la_gracia_no_cobra(minutos):
    r = cobro(minutos)
    assert r.total == 0 and r.minutos_cobrados == 0 and r.horas_cobradas == 0 and r.bloques_cobrados == 0


@pytest.mark.parametrize(
    "minutos, total, horas, bloques",
    [
        (5.01, 1000, 0, 1),   # pasada la gracia: primer bloque
        (15, 1000, 0, 1),
        (15.5, 2000, 0, 2),
        (20, 2000, 0, 2),
        (30, 2000, 0, 2),
        (45, 3000, 0, 3),
        (46, 4000, 1, 0),     # 4 bloques = 1 hora
        (60, 4000, 1, 0),
        (61, 5000, 1, 1),
        (70, 5000, 1, 1),
        (120, 8000, 2, 0),
        (170, 12000, 3, 0),   # 2 h 50 min: 2 h + 4 bloques = 3 h
        (165, 11000, 2, 3),
        (24 * 60, 96000, 24, 0),  # sin tope diario
    ],
)
def test_horas_completas_mas_bloques(minutos, total, horas, bloques):
    r = cobro(minutos)
    assert (r.total, r.horas_cobradas, r.bloques_cobrados) == (total, horas, bloques)
    assert r.minutos_cobrados == horas * 60 + bloques * 15


def test_moto_usa_su_propio_bloque():
    assert cobro(20, MOTO).total == 1000
    assert cobro(65, MOTO).total == 2500


def test_el_dia_de_la_semana_y_la_hora_no_cambian_el_precio():
    domingo_noche = datetime(2026, 11, 29, 23, 0, tzinfo=TZ_COLOMBIA)
    assert calcular_cobro(domingo_noche, domingo_noche + timedelta(hours=2), CARRO, PARAMS).total == 8000


def test_gracia_configurable():
    assert cobro(10, params=ParametrosCobro(gracia_minutos=10)).total == 0
    assert cobro(10, params=ParametrosCobro(gracia_minutos=0)).total == 1000


def test_los_minutos_totales_se_truncan():
    r = calcular_cobro(ENTRADA, ENTRADA + timedelta(minutes=70, seconds=59), CARRO, PARAMS)
    assert r.minutos_totales == 70


def test_salida_antes_de_la_entrada_es_error():
    with pytest.raises(ValueError):
        calcular_cobro(ENTRADA, ENTRADA - timedelta(minutes=1), CARRO, PARAMS)


def test_las_fechas_deben_traer_zona_horaria():
    with pytest.raises(ValueError):
        calcular_cobro(datetime(2026, 11, 23, 10), datetime(2026, 11, 23, 11), CARRO, PARAMS)


def test_funciona_con_utc():
    e = datetime(2026, 11, 23, 15, 0, tzinfo=timezone.utc)
    assert calcular_cobro(e, e + timedelta(minutes=70), CARRO, PARAMS).total == 5000


def test_el_detalle_es_json_serializable():
    d = cobro(70).detalle()
    assert json.loads(json.dumps(d)) == d
    assert d["total"] == 5000 and d["valorBloque"] == 1000 and d["periodos"] == [] and d["topeAplicado"] is False
