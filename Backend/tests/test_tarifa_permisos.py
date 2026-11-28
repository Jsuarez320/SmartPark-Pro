"""Qué parámetros de cobro puede cambiar cada rol."""
import pytest

from app.core.errors import NegocioError
from app.services.tarifa_service import CAMPOS_JORNADA, validar_permiso_configuracion


def test_el_empleado_puede_cambiar_los_horarios_de_jornada():
    validar_permiso_configuracion({c: "08:00" for c in CAMPOS_JORNADA}, es_admin=False)


@pytest.mark.parametrize(
    "cambios",
    [
        {"gracia_minutos": 30},
        {"umbral_vencimiento_dias": 10},
        {"nocturna_inicio": "20:00"},
        {"jornada_manana_inicio": "07:00", "gracia_minutos": 30},  # mezclado: se rechaza todo
    ],
)
def test_el_empleado_no_puede_cambiar_otros_parametros(cambios):
    with pytest.raises(NegocioError) as e:
        validar_permiso_configuracion(cambios, es_admin=False)
    assert e.value.status_code == 403


def test_el_admin_puede_cambiar_cualquier_parametro():
    validar_permiso_configuracion({"gracia_minutos": 30, "nocturna_inicio": "20:00"}, es_admin=True)
