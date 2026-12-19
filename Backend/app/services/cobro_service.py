"""Cálculo del cobro por horas. FUNCIONES PURAS: sin base de datos, sin reloj, sin HTTP.

Reglas (una sola tarifa, igual todos los días y a toda hora):

1. Gracia: si la estadía dura `gracia_minutos` o menos, no se cobra nada.
2. Pasada la gracia, la estadía se cobra en horas completas (`valor_hora`) más la fracción restante en
   bloques de 15 minutos INICIADOS (`valor_bloque`). Si la fracción llega a 4 bloques cuenta como una hora.
3. La gracia se aplica una sola vez sobre la estadía total.
4. Dinero en `Decimal`; las fechas deben traer zona horaria. La hora local es la de Colombia.
"""
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from math import ceil
from zoneinfo import ZoneInfo

TZ_COLOMBIA = ZoneInfo("America/Bogota")

BLOQUES_POR_HORA = 4
_SEGUNDOS_BLOQUE = 15 * 60


@dataclass(frozen=True)
class TarifaCobro:
    """Snapshot de una `TarifaVersion` con lo que necesita el cálculo."""

    valor_hora: Decimal
    valor_bloque: Decimal  # cada 15 minutos


@dataclass(frozen=True)
class ParametrosCobro:
    gracia_minutos: int = 5


@dataclass(frozen=True)
class ResultadoCobro:
    minutos_totales: int
    minutos_cobrados: int
    horas_cobradas: int  # horas completas cobradas
    bloques_cobrados: int  # bloques de 15 min de la fracción (0 a 3)
    valor_hora: Decimal
    valor_bloque: Decimal
    total: Decimal

    def detalle(self) -> dict:
        """Desglose serializable a JSON (se guarda en salidas.detalle_cobro y en el recibo).

        `topeAplicado` y `periodos` se conservan vacíos por compatibilidad con recibos antiguos.
        """
        return {
            "minutosTotales": self.minutos_totales,
            "minutosCobrados": self.minutos_cobrados,
            "horasCobradas": self.horas_cobradas,
            "bloquesCobrados": self.bloques_cobrados,
            "valorHora": _pesos(self.valor_hora),
            "valorBloque": _pesos(self.valor_bloque),
            "total": _pesos(self.total),
            "topeAplicado": False,
            "periodos": [],
        }


def _pesos(valor: Decimal) -> int:
    return int(valor)


def calcular_cobro(
    entrada: datetime,
    salida: datetime,
    tarifa: TarifaCobro,
    parametros: ParametrosCobro = ParametrosCobro(),
) -> ResultadoCobro:
    """Cobro de una estadía por horas. Ver las reglas en la cabecera del módulo."""
    if entrada.tzinfo is None or salida.tzinfo is None:
        raise ValueError("Las fechas deben incluir zona horaria")
    if salida < entrada:
        raise ValueError("La salida no puede ser anterior a la entrada")

    segundos = (salida - entrada).total_seconds()
    minutos_totales = int(segundos // 60)

    if segundos <= parametros.gracia_minutos * 60:
        return ResultadoCobro(minutos_totales, 0, 0, 0, tarifa.valor_hora, tarifa.valor_bloque, Decimal(0))

    horas = int(segundos // 3600)
    bloques = ceil((segundos - horas * 3600) / _SEGUNDOS_BLOQUE)
    if bloques >= BLOQUES_POR_HORA:
        horas += 1
        bloques = 0

    total = horas * tarifa.valor_hora + bloques * tarifa.valor_bloque
    return ResultadoCobro(
        minutos_totales=minutos_totales,
        minutos_cobrados=horas * 60 + bloques * 15,
        horas_cobradas=horas,
        bloques_cobrados=bloques,
        valor_hora=tarifa.valor_hora,
        valor_bloque=tarifa.valor_bloque,
        total=total,
    )
