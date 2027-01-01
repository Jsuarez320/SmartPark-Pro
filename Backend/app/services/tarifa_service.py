"""Tarifas versionadas, parámetros de cobro, festivos y simulación de cobro.

Los cambios de precio NUNCA hacen UPDATE: cierran la versión vigente y crean otra, así los
cobros históricos (que guardan `tarifa_version_id` y su snapshot en el recibo) no cambian.
"""
import uuid
from datetime import date, datetime, time
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.errors import NegocioError, traducir_errores
from app.core.festivos_co import festivos_colombia
from app.models.catalogos import TarifaVersion
from app.models.usuario import Usuario
from app.repositories import tarifa_repository as repo
from app.schemas.tarifa import (
    ConfiguracionCobroIn,
    ConfiguracionCobroOut,
    FestivoIn,
    FestivoOut,
    PrecargaFestivosOut,
    SimularRequest,
    SimularResponse,
    TarifaIn,
    TarifaOut,
)
from app.services.cobro_service import ParametrosCobro, TarifaCobro, calcular_cobro
from app.services.vigencia import HorarioJornadas

# Defaults si falta la clave en `configuracion` (la migración las siembra; esto es una red de seguridad).
_DEFAULTS = {
    "gracia_minutos": 5,
    "umbral_vencimiento_dias": 3,
    "dias_gracia_pendiente": 3,
    "jornada_manana_inicio": "07:00",
    "jornada_manana_fin": "14:00",
    "jornada_tarde_inicio": "12:00",
    "jornada_tarde_fin": "19:00",
}

# Parámetros que un empleado (no admin) puede cambiar.
CAMPOS_JORNADA = frozenset(
    {"jornada_manana_inicio", "jornada_manana_fin", "jornada_tarde_inicio", "jornada_tarde_fin"}
)

_CAMPOS_PRECIO = (
    "valor_hora",
    "valor_bloque_15",
    "mensualidad_1_dia",
    "mensualidad_15_dias",
    "mensualidad_1_mes",
    "mensualidad_media_1_dia",
    "mensualidad_media_15_dias",
    "mensualidad_media_1_mes",
)


def _entero_o_none(valor) -> int | None:
    return None if valor is None else int(valor)


def _hora(texto: str) -> time:
    h, m = texto.split(":")
    return time(int(h), int(m))


def _tarifa_out(v: TarifaVersion, tipo: str) -> TarifaOut:
    return TarifaOut(
        id=v.id,
        tipo=tipo,  # type: ignore[arg-type]
        valor_hora=int(v.valor_hora),
        valor_bloque_15=int(v.valor_bloque_15),
        mensualidad_1_dia=int(v.mensualidad_1_dia),
        mensualidad_15_dias=int(v.mensualidad_15_dias),
        mensualidad_1_mes=int(v.mensualidad_1_mes),
        mensualidad_media_1_dia=_entero_o_none(v.mensualidad_media_1_dia),
        mensualidad_media_15_dias=_entero_o_none(v.mensualidad_media_15_dias),
        mensualidad_media_1_mes=_entero_o_none(v.mensualidad_media_1_mes),
        vigente_desde=v.vigente_desde,
        vigente_hasta=v.vigente_hasta,
    )


def _tipo_o_error(db: Session, nombre: str):
    tipo = repo.obtener_tipo_vehiculo(db, nombre)
    if tipo is None:
        raise NegocioError(404, f"El tipo de vehículo «{nombre}» no existe")
    return tipo


def version_vigente_o_error(db: Session, tipo_vehiculo: str, momento: datetime) -> TarifaVersion:
    """Tarifa en vigor en `momento` para el tipo de vehículo; 422 si no hay."""
    t = repo.obtener_tipo_vehiculo(db, tipo_vehiculo)
    if t is None:
        raise NegocioError(422, f"El tipo de vehículo «{tipo_vehiculo}» no existe")
    version = repo.version_vigente(db, t.id, momento)
    if version is None:
        raise NegocioError(422, f"No hay tarifa configurada para {tipo_vehiculo}. Pídele al administrador que la cargue.")
    return version


def a_tarifa_cobro(v: TarifaVersion) -> TarifaCobro:
    """Convierte una versión de BD al snapshot que usa la función pura de cobro."""
    return TarifaCobro(
        valor_hora=v.valor_hora,
        valor_bloque=v.valor_bloque_15,
    )


# ------------------------------------------------------------------ tarifas
def listar_vigentes(db: Session) -> list[TarifaOut]:
    nombres = {t.id: t.nombre.lower() for t in repo.listar_tipos_vehiculo(db)}
    return [_tarifa_out(v, nombres[v.tipo_vehiculo_id]) for v in repo.listar_versiones_vigentes(db)]


def listar_historial(db: Session, tipo: str, limite: int) -> list[TarifaOut]:
    t = _tipo_o_error(db, tipo)
    return [_tarifa_out(v, t.nombre.lower()) for v in repo.listar_historial(db, t.id, limite)]


def actualizar_tarifa(db: Session, tipo: str, data: TarifaIn, usuario_id: uuid.UUID) -> TarifaOut:
    """Crea una nueva versión vigente. Si los valores no cambian, devuelve la vigente sin crear nada."""
    t = _tipo_o_error(db, tipo)
    nuevos = data.model_dump()

    with traducir_errores(db):
        actual = repo.version_vigente(db, t.id, bloquear=True)

        if actual is not None:
            iguales = all(_entero_o_none(nuevos[c]) == _entero_o_none(getattr(actual, c)) for c in _CAMPOS_PRECIO)
            if iguales:
                return _tarifa_out(actual, t.nombre.lower())
            repo.cerrar_version(db, actual)

        # Columnas legacy (tope diario, festivo, nocturna): ya no se usan; se rellenan para cumplir las restricciones.
        legacy = {
            "valor_dia": nuevos["valor_hora"],
            "valor_hora_festivo": nuevos["valor_hora"],
            "valor_dia_festivo": nuevos["valor_hora"],
            "nocturna_activa": False,
            "valor_hora_nocturna": None,
        }
        nueva = repo.crear_version(db, tipo_vehiculo_id=t.id, creado_por=usuario_id, **nuevos, **legacy)
        db.commit()
        db.refresh(nueva)
    return _tarifa_out(nueva, t.nombre.lower())


# ------------------------------------------------------------------ parámetros de cobro
def obtener_configuracion(db: Session) -> ConfiguracionCobroOut:
    valores = {**_DEFAULTS, **repo.obtener_configuracion(db)}
    return ConfiguracionCobroOut(
        gracia_minutos=int(valores["gracia_minutos"]),
        umbral_vencimiento_dias=int(valores["umbral_vencimiento_dias"]),
        dias_gracia_pendiente=int(valores["dias_gracia_pendiente"]),
        jornada_manana_inicio=str(valores["jornada_manana_inicio"]),
        jornada_manana_fin=str(valores["jornada_manana_fin"]),
        jornada_tarde_inicio=str(valores["jornada_tarde_inicio"]),
        jornada_tarde_fin=str(valores["jornada_tarde_fin"]),
    )


def validar_permiso_configuracion(cambios: dict, es_admin: bool) -> None:
    """403 si alguien que no es admin intenta cambiar algo distinto de los horarios de jornada."""
    if not es_admin and not CAMPOS_JORNADA.issuperset(cambios):
        raise NegocioError(403, "Solo un administrador puede cambiar esos parámetros")


def actualizar_configuracion(
    db: Session, data: ConfiguracionCobroIn, usuario: Usuario
) -> ConfiguracionCobroOut:
    cambios = data.model_dump(exclude_none=True)
    if not cambios:
        raise NegocioError(422, "No hay ningún valor para actualizar")
    validar_permiso_configuracion(cambios, usuario.es_admin)

    final = {**obtener_configuracion(db).model_dump(), **cambios}
    for jornada in ("manana", "tarde"):
        if _hora(final[f"jornada_{jornada}_inicio"]) >= _hora(final[f"jornada_{jornada}_fin"]):
            raise NegocioError(422, f"La jornada de {'mañana' if jornada == 'manana' else 'tarde'} debe terminar después de empezar")

    for clave, valor in cambios.items():
        repo.guardar_configuracion(db, clave, valor, usuario.id)
    db.commit()
    return obtener_configuracion(db)


def parametros_cobro(db: Session) -> ParametrosCobro:
    """Parámetros para `calcular_cobro`."""
    return ParametrosCobro(gracia_minutos=obtener_configuracion(db).gracia_minutos)


def horario_jornadas(db: Session) -> HorarioJornadas:
    cfg = obtener_configuracion(db)
    return HorarioJornadas(
        manana_inicio=_hora(cfg.jornada_manana_inicio),
        manana_fin=_hora(cfg.jornada_manana_fin),
        tarde_inicio=_hora(cfg.jornada_tarde_inicio),
        tarde_fin=_hora(cfg.jornada_tarde_fin),
    )


# ------------------------------------------------------------------ festivos
def listar_festivos(db: Session, anio: int) -> list[FestivoOut]:
    filas = repo.listar_festivos(db, date(anio, 1, 1), date(anio, 12, 31))
    return [FestivoOut(fecha=f.fecha, nombre=f.nombre) for f in filas]


def agregar_festivo(db: Session, data: FestivoIn) -> FestivoOut:
    with traducir_errores(db):
        if repo.obtener_festivo(db, data.fecha) is not None:
            raise NegocioError(409, f"El {data.fecha.isoformat()} ya es festivo")
        f = repo.agregar_festivo(db, data.fecha, data.nombre)
        db.commit()
    return FestivoOut(fecha=f.fecha, nombre=f.nombre)


def eliminar_festivo(db: Session, fecha: date) -> None:
    if repo.eliminar_festivo(db, fecha) == 0:
        db.rollback()
        raise NegocioError(404, f"El {fecha.isoformat()} no está en la lista de festivos")
    db.commit()


def precargar_festivos(db: Session, anio: int) -> PrecargaFestivosOut:
    """Agrega los festivos oficiales del año que aún no estén (no pisa los que el admin ya editó)."""
    agregados = existentes = 0
    with traducir_errores(db):
        for fecha, nombre in festivos_colombia(anio).items():
            if repo.obtener_festivo(db, fecha) is not None:
                existentes += 1
            else:
                repo.agregar_festivo(db, fecha, nombre)
                agregados += 1
        db.commit()
    return PrecargaFestivosOut(anio=anio, agregados=agregados, existentes=existentes)


# ------------------------------------------------------------------ simulación
def simular(db: Session, data: SimularRequest, ahora: datetime) -> SimularResponse:
    """Calcula cuánto se cobraría por una estadía con la tarifa vigente en la hora de salida."""
    salida = data.salida or ahora
    if salida < data.entrada:
        raise NegocioError(422, "La salida no puede ser anterior a la entrada")

    t = _tipo_o_error(db, data.tipo)
    version = repo.version_vigente(db, t.id, salida)
    if version is None:
        raise NegocioError(422, f"No hay tarifa configurada para {data.tipo} en esa fecha")

    r = calcular_cobro(data.entrada, salida, a_tarifa_cobro(version), parametros_cobro(db))
    # `detalle()` ya trae las claves en camelCase, igual que los alias del schema.
    return SimularResponse.model_validate({**r.detalle(), "tarifaId": version.id})
