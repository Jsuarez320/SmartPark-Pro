import { api } from "@/shared/api/api";
import type { ReciboApi } from "@/shared/types/recibo";
import type {
  AbrirCajaDatos,
  CerrarCajaDatos,
  DesgloseIngresos,
  MovimientoManualDatos,
  PeriodoFiltro,
  ResumenTurno,
  Transaccion,
  UltimaBase,
} from "../caja.types";

/** Caja abierta con su resumen en vivo, o null si no hay ninguna. */
export async function obtenerTurnoActual(): Promise<ResumenTurno | null> {
  const { data } = await api.get<ResumenTurno | null>("/caja/turno");
  return data;
}

export async function abrirTurno(datos: AbrirCajaDatos): Promise<ResumenTurno> {
  const { data } = await api.post<ResumenTurno>("/caja/turno/abrir", datos);
  return data;
}

/** Bases de la última caja cerrada para sugerirlas al abrir; null si nunca se ha cerrado una. */
export async function obtenerUltimaBase(): Promise<UltimaBase | null> {
  const { data } = await api.get<UltimaBase | null>("/caja/ultima-base");
  return data;
}

/** Ingreso o retiro manual con motivo en la caja abierta; devuelve el resumen actualizado. */
export async function registrarMovimientoManual(datos: MovimientoManualDatos): Promise<ResumenTurno> {
  const { data } = await api.post<ResumenTurno>("/caja/turno/movimientos", datos);
  return data;
}

/** Cierra la caja y devuelve el resumen del día (el backend lo guarda también como recibo de cierre). */
export async function cerrarTurno(datos: CerrarCajaDatos): Promise<ResumenTurno> {
  const { data } = await api.post<ResumenTurno>("/caja/turno/cerrar", datos);
  return data;
}

export async function obtenerDetalleTurno(turnoId: string): Promise<ResumenTurno> {
  const { data } = await api.get<ResumenTurno>(`/caja/turnos/${turnoId}`);
  return data;
}

/** Historial de turnos (administrador). */
export async function obtenerHistorial(limit = 20): Promise<ResumenTurno[]> {
  const { data } = await api.get<ResumenTurno[]>("/caja/turnos", { params: { limit } });
  return data;
}

export async function obtenerIngresos(periodo: PeriodoFiltro): Promise<DesgloseIngresos> {
  const { data } = await api.get<DesgloseIngresos>("/caja/ingresos", { params: { periodo } });
  return data;
}

export async function obtenerTransacciones(periodo: PeriodoFiltro): Promise<Transaccion[]> {
  const { data } = await api.get<Transaccion[]>("/caja/transacciones", { params: { periodo } });
  return data;
}

/**
 * Recibo del cierre listo para imprimir, armado con la respuesta del cierre (es el mismo resumen que
 * el backend guardó como snapshot). Null si el turno aún no tiene recibo (sigue abierto).
 */
export function reciboDeCierre(r: ResumenTurno): ReciboApi | null {
  if (!r.reciboId || r.reciboNumero == null) return null;
  return {
    id: r.reciboId,
    numero: r.reciboNumero,
    tipo: "cierre_caja",
    placa: null,
    creadoEn: r.fechaCierre ?? new Date().toISOString(),
    reimpresiones: 0,
    contenido: {
      turnoId: r.turnoId,
      abiertoPor: r.abiertoPor,
      cerradoPor: r.cerradoPor,
      fechaApertura: r.fechaApertura,
      fechaCierre: r.fechaCierre,
      horasTurno: r.horasTurno,
      baseEfectivo: r.baseEfectivo,
      baseTransferencia: r.baseTransferencia,
      efectivo: r.efectivo,
      transferencia: r.transferencia,
      totalRecaudado: r.totalRecaudado,
      movimientosEfectivo: r.movimientosEfectivo,
      movimientosTransferencia: r.movimientosTransferencia,
      totalTransacciones: r.totalTransacciones,
      ingresosManualesEfectivo: r.ingresosManualesEfectivo,
      ingresosManualesTransferencia: r.ingresosManualesTransferencia,
      retirosEfectivo: r.retirosEfectivo,
      retirosTransferencia: r.retirosTransferencia,
      movimientosManuales: r.movimientosManuales ?? [],
      esperadoEfectivo: r.esperadoEfectivo,
      esperadoTransferencia: r.esperadoTransferencia,
      efectivoContado: r.efectivoContado,
      diferenciaEfectivo: r.diferenciaEfectivo,
      notas: r.notas,
      movimientos: r.movimientos ?? [],
    },
  };
}
