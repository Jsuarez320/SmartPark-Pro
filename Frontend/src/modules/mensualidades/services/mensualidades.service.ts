import { api } from "@/shared/api/api";
import type {
  CrearMensualidadDatos,
  EditarMensualidadDatos,
  EstadoMensualidad,
  HorariosJornada,
  Mensualidad,
  MensualidadDetalle,
  PreciosMensualidad,
  RenovarMensualidadDatos,
  RespuestaMensualidad,
  ResumenMensualidades,
} from "../mensualidades.types";

export async function listarMensualidades(estado?: EstadoMensualidad, q?: string): Promise<Mensualidad[]> {
  const { data } = await api.get<Mensualidad[]>("/mensualidades", { params: { estado, q: q || undefined } });
  return data;
}

export async function obtenerResumen(): Promise<ResumenMensualidades> {
  const { data } = await api.get<ResumenMensualidades>("/mensualidades/resumen");
  return data;
}

export async function obtenerDetalle(id: string): Promise<MensualidadDetalle> {
  const { data } = await api.get<MensualidadDetalle>(`/mensualidades/${id}`);
  return data;
}

/** Registra la mensualidad y cobra el primer periodo (exige caja abierta y medio de pago). */
export async function crearMensualidad(datos: CrearMensualidadDatos): Promise<RespuestaMensualidad> {
  const { data } = await api.post<RespuestaMensualidad>("/mensualidades", datos);
  return data;
}

export async function editarMensualidad(id: string, cambios: EditarMensualidadDatos): Promise<Mensualidad> {
  const { data } = await api.put<Mensualidad>(`/mensualidades/${id}`, cambios);
  return data;
}

/** Registra un pago nuevo y extiende la vigencia (exige caja abierta y medio de pago). */
export async function renovarMensualidad(id: string, datos: RenovarMensualidadDatos): Promise<RespuestaMensualidad> {
  const { data } = await api.post<RespuestaMensualidad>(`/mensualidades/${id}/renovar`, datos);
  return data;
}

/** Extiende el vencimiento por los días de gracia configurados, sin cobrar (queda «pendiente de pago»). */
export async function renovarConPagoPendiente(id: string): Promise<Mensualidad> {
  const { data } = await api.post<Mensualidad>(`/mensualidades/${id}/renovar-pendiente`);
  return data;
}

/** Horarios configurados de las jornadas (lectura permitida a cualquier usuario autenticado). */
export async function obtenerHorarios(): Promise<HorariosJornada> {
  const { data } = await api.get<HorariosJornada>("/tarifas/configuracion");
  return data;
}

interface TarifaApi {
  tipo: "carro" | "moto";
  mensualidad1Dia: number;
  mensualidad15Dias: number;
  mensualidad1Mes: number;
  mensualidadMedia1Dia: number | null;
  mensualidadMedia15Dias: number | null;
  mensualidadMedia1Mes: number | null;
}

/** Precios de mensualidad vigentes (lectura permitida a cualquier usuario autenticado). */
export async function obtenerPrecios(): Promise<PreciosMensualidad> {
  const { data } = await api.get<TarifaApi[]>("/tarifas/vigentes");
  const precios = {} as PreciosMensualidad;
  for (const t of data) {
    precios[t.tipo] = {
      completa: { "1_dia": t.mensualidad1Dia, "15_dias": t.mensualidad15Dias, "1_mes": t.mensualidad1Mes },
      media: {
        ...(t.mensualidadMedia1Dia != null && { "1_dia": t.mensualidadMedia1Dia }),
        ...(t.mensualidadMedia15Dias != null && { "15_dias": t.mensualidadMedia15Dias }),
        ...(t.mensualidadMedia1Mes != null && { "1_mes": t.mensualidadMedia1Mes }),
      },
    };
  }
  return precios;
}
