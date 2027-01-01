import re
from datetime import date, datetime
from pydantic import Field, field_validator

from app.schemas.base import CamelModel
from app.schemas.vehiculo import TipoVehiculo

# Valores en pesos COP enteros (la BD los guarda como NUMERIC(12,2)).
Pesos = Field(gt=0, le=100_000_000)

_HORA = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


class TarifaIn(CamelModel):
    """Valores de un tipo de vehículo. Guardarlos crea una NUEVA versión."""

    valor_hora: int = Pesos
    valor_bloque_15: int = Pesos
    mensualidad_1_dia: int = Pesos
    mensualidad_15_dias: int = Pesos
    mensualidad_1_mes: int = Pesos
    # Media jornada (mañana o tarde). None = sin definir: se cobra como jornada completa.
    mensualidad_media_1_dia: int | None = Field(default=None, gt=0, le=100_000_000)
    mensualidad_media_15_dias: int | None = Field(default=None, gt=0, le=100_000_000)
    mensualidad_media_1_mes: int | None = Field(default=None, gt=0, le=100_000_000)


class TarifaOut(CamelModel):
    id: int
    tipo: TipoVehiculo
    valor_hora: int
    valor_bloque_15: int
    mensualidad_1_dia: int
    mensualidad_15_dias: int
    mensualidad_1_mes: int
    mensualidad_media_1_dia: int | None = None
    mensualidad_media_15_dias: int | None = None
    mensualidad_media_1_mes: int | None = None
    vigente_desde: datetime
    vigente_hasta: datetime | None


# ------------------------------------------------------------------ parámetros de cobro
class ConfiguracionCobroOut(CamelModel):
    gracia_minutos: int
    umbral_vencimiento_dias: int
    # Días extra que se dan al renovar una mensualidad con pago pendiente.
    dias_gracia_pendiente: int
    jornada_manana_inicio: str
    jornada_manana_fin: str
    jornada_tarde_inicio: str
    jornada_tarde_fin: str


class ConfiguracionCobroIn(CamelModel):
    """Actualización parcial: solo cambian los campos enviados."""

    gracia_minutos: int | None = Field(default=None, ge=0, le=60)
    umbral_vencimiento_dias: int | None = Field(default=None, ge=0, le=30)
    dias_gracia_pendiente: int | None = Field(default=None, ge=1, le=30)
    jornada_manana_inicio: str | None = None
    jornada_manana_fin: str | None = None
    jornada_tarde_inicio: str | None = None
    jornada_tarde_fin: str | None = None

    @field_validator(
        "jornada_manana_inicio", "jornada_manana_fin",
        "jornada_tarde_inicio", "jornada_tarde_fin",
    )
    @classmethod
    def _hora(cls, v: str | None) -> str | None:
        if v is not None and not _HORA.match(v):
            raise ValueError("Usa el formato HH:MM de 24 horas (ej. 19:00)")
        return v


# ------------------------------------------------------------------ festivos
class FestivoIn(CamelModel):
    fecha: date
    nombre: str = Field(min_length=1, max_length=80)

    @field_validator("nombre")
    @classmethod
    def _nombre(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("No puede estar vacío")
        return v


class FestivoOut(CamelModel):
    fecha: date
    nombre: str


class PrecargaFestivosOut(CamelModel):
    anio: int
    agregados: int
    existentes: int


# ------------------------------------------------------------------ simulación
class SimularRequest(CamelModel):
    tipo: TipoVehiculo
    entrada: datetime
    # Si se omite, se usa la hora actual del servidor.
    salida: datetime | None = None

    @field_validator("entrada", "salida")
    @classmethod
    def _con_zona(cls, v: datetime | None) -> datetime | None:
        if v is not None and v.tzinfo is None:
            raise ValueError("La fecha debe incluir zona horaria (ej. 2026-11-23T10:00:00-05:00)")
        return v


class SimularResponse(CamelModel):
    tarifa_id: int
    minutos_totales: int
    minutos_cobrados: int
    horas_cobradas: int
    bloques_cobrados: int = 0
    valor_hora: int
    valor_bloque: int
    total: int
