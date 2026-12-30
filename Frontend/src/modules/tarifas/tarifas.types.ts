export type TipoVehiculo = "carro" | "moto";

/** Precios vigentes (o históricos) de un tipo de vehículo. Pesos COP. */
export interface Tarifa {
  id: number;
  tipo: TipoVehiculo;
  valorHora: number;
  /** Valor de cada bloque de 15 minutos (para la fracción de hora). */
  valorBloque15: number;
  mensualidad1Dia: number;
  mensualidad15Dias: number;
  mensualidad1Mes: number;
  vigenteDesde: string;
  vigenteHasta: string | null;
}

/** Lo que se envía al guardar: crea una NUEVA versión (la anterior no se modifica). */
export type TarifaInput = Omit<Tarifa, "id" | "tipo" | "vigenteDesde" | "vigenteHasta">;

export interface ConfiguracionCobro {
  graciaMinutos: number;
  umbralVencimientoDias: number;
  /** Días extra al renovar una mensualidad con pago pendiente. */
  diasGraciaPendiente: number;
  jornadaMananaInicio: string;
  jornadaMananaFin: string;
  jornadaTardeInicio: string;
  jornadaTardeFin: string;
}

export interface Festivo {
  fecha: string;
  nombre: string;
}

export interface PrecargaFestivos {
  anio: number;
  agregados: number;
  existentes: number;
}

export interface SimulacionRequest {
  tipo: TipoVehiculo;
  /** ISO 8601 con zona horaria. */
  entrada: string;
  /** Si se omite, el servidor usa su hora actual. */
  salida?: string;
}

export interface Simulacion {
  tarifaId: number;
  minutosTotales: number;
  minutosCobrados: number;
  horasCobradas: number;
  bloquesCobrados: number;
  valorHora: number;
  valorBloque: number;
  total: number;
}
