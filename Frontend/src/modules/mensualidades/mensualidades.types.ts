import type { Jornada, MedioPago, PeriodoMensualidad, ReciboApi, TipoVehiculo } from "@/shared/types/recibo";

export type { Jornada, MedioPago, PeriodoMensualidad, TipoVehiculo };

export type EstadoMensualidad = "vigente" | "por_vencer" | "pendiente_pago" | "vencida" | "programada";

/** Mensualidad con su periodo actual y su estado. Pesos COP, fechas "YYYY-MM-DD". */
export interface Mensualidad {
  /** Id del periodo actual. Sirve en detalle, edición y renovación mientras no se renueve. */
  id: string;
  cliente: string;
  celular: string | null;
  placa: string;
  placaAlterna: string | null;
  tipoVehiculo: TipoVehiculo;
  tarjeta: string | null;
  periodo: PeriodoMensualidad;
  jornada: Jornada;
  fechaInicio: string;
  fechaFin: string;
  /** Días que faltan para el vencimiento (negativo si ya venció). */
  diasRestantes: number;
  estado: EstadoMensualidad;
  valorPagado: number;
  /** Renovada con pago pendiente: `fechaFin` ya incluye los días de gracia. */
  pendientePago: boolean;
  graciaDias: number | null;
}

export interface PeriodoPagado {
  id: string;
  periodo: PeriodoMensualidad;
  jornada: Jornada;
  fechaInicio: string;
  fechaFin: string;
  valorPagado: number;
  medioPago: MedioPago | null;
  reciboNumero: number | null;
}

export interface MensualidadDetalle extends Mensualidad {
  periodos: PeriodoPagado[];
}

export interface ResumenMensualidades {
  vigentes: number;
  porVencer: number;
  pendientesPago: number;
  vencidas: number;
  umbralDias: number;
}

export interface CrearMensualidadDatos {
  nombre: string;
  celular?: string;
  placa: string;
  placaAlterna?: string;
  tipoVehiculo: TipoVehiculo;
  tarjeta?: string;
  periodo: PeriodoMensualidad;
  jornada: Jornada;
  /** Primer día (AAAA-MM-DD). Sin él empieza hoy; no puede ser anterior a hoy. */
  fechaInicio?: string;
  medioPago: MedioPago;
  referencia?: string;
}

/** Edición parcial: solo se envían los campos que cambian; `null` borra placa alterna, tarjeta o celular. */
export interface EditarMensualidadDatos {
  nombre?: string;
  celular?: string | null;
  placa?: string;
  placaAlterna?: string | null;
  tarjeta?: string | null;
  jornada?: Jornada;
}

export interface RenovarMensualidadDatos {
  periodo?: PeriodoMensualidad;
  jornada?: Jornada;
  medioPago: MedioPago;
  referencia?: string;
}

/** Respuesta de registrar y renovar: la mensualidad actualizada y el recibo del pago. */
export interface RespuestaMensualidad {
  mensaje: string;
  mensualidad: Mensualidad;
  recibo: ReciboApi;
}

/** Precios de mensualidad vigentes por tipo de vehículo (para mostrar el total antes de cobrar). */
export type PreciosMensualidad = Record<
  TipoVehiculo,
  { completa: Record<PeriodoMensualidad, number>; media: Partial<Record<PeriodoMensualidad, number>> }
>;

/** Lo que se cobrará: mañana y tarde usan el precio de media jornada; si no está definido, el de jornada completa. */
export function precioMensualidad(
  precios: PreciosMensualidad | undefined,
  tipo: TipoVehiculo,
  periodo: PeriodoMensualidad,
  jornada: Jornada,
): number | undefined {
  const p = precios?.[tipo];
  if (!p) return undefined;
  return (jornada === "completa" ? undefined : p.media[periodo]) ?? p.completa[periodo];
}

/** Horario de cada jornada ("HH:MM"). La jornada completa no tiene restricción. */
export interface HorariosJornada {
  jornadaMananaInicio: string;
  jornadaMananaFin: string;
  jornadaTardeInicio: string;
  jornadaTardeFin: string;
  /** Días extra que se dan al renovar con pago pendiente. */
  diasGraciaPendiente: number;
}

/** "07:00" → "7:00 a. m."; "14:00" → "2:00 p. m.". */
export function horaLegible(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const sufijo = h < 12 ? "a. m." : "p. m.";
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${sufijo}`;
}

/** Nombre de la jornada con su horario, para los selectores: "Mañana (7:00 a. m. – 2:00 p. m.)". */
export function etiquetaJornada(j: Jornada, h: HorariosJornada | undefined): string {
  if (!h || j === "completa") return NOMBRE_JORNADA[j];
  const [ini, fin] = j === "manana" ? [h.jornadaMananaInicio, h.jornadaMananaFin] : [h.jornadaTardeInicio, h.jornadaTardeFin];
  return `${NOMBRE_JORNADA[j]} (${horaLegible(ini)} – ${horaLegible(fin)})`;
}

export const NOMBRE_PERIODO: Record<PeriodoMensualidad, string> = {
  "1_dia": "1 día",
  "15_dias": "15 días",
  "1_mes": "1 mes",
};

export const NOMBRE_JORNADA: Record<Jornada, string> = {
  manana: "Mañana",
  tarde: "Tarde",
  completa: "Completa",
};
