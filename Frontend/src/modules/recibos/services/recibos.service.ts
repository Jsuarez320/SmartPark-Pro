import { api } from "@/shared/api/api";
import type { FiltrosRecibos, ReciboApi, ReciboResumen, Reimpresion } from "../recibos.types";

/** Recibos anteriores, los más recientes primero. */
export async function buscarRecibos(f: FiltrosRecibos): Promise<ReciboResumen[]> {
  const { data } = await api.get<ReciboResumen[]>("/recibos", {
    params: { numero: f.numero, placa: f.placa, tipo: f.tipo, desde: f.desde, hasta: f.hasta, limit: f.limit, offset: f.offset },
  });
  return data;
}

const MAXIMO_POR_PAGINA = 200;

/** Total y número de cobros de un día, sumando sus recibos de pago y de mensualidad (todas las páginas). */
export async function obtenerCobrosDelDia(dia: string): Promise<{ total: number; pagos: number }> {
  let total = 0;
  let pagos = 0;
  for (const tipo of ["pago", "mensualidad"] as const) {
    for (let offset = 0; ; offset += MAXIMO_POR_PAGINA) {
      const pagina = await buscarRecibos({ tipo, desde: dia, hasta: dia, limit: MAXIMO_POR_PAGINA, offset });
      for (const r of pagina) {
        if (!r.total) continue; // salidas sin cobro (gracia o mensualidad)
        total += r.total;
        pagos += 1;
      }
      if (pagina.length < MAXIMO_POR_PAGINA) break;
    }
  }
  return { total, pagos };
}

/** El recibo con su contenido guardado (lo que se imprime). */
export async function obtenerRecibo(id: string): Promise<ReciboApi> {
  const { data } = await api.get<ReciboApi>(`/recibos/${id}`);
  return data;
}

/**
 * Registra la reimpresión y devuelve el contenido GUARDADO, idéntico al original, con `reimpresiones`
 * incrementado: el ticket debe imprimirse como COPIA. No recalcula nada ni crea un recibo nuevo.
 */
export async function reimprimirRecibo(id: string): Promise<ReciboApi> {
  const { data } = await api.post<ReciboApi>(`/recibos/${id}/reimprimir`);
  return data;
}

/** Quién reimprimió un recibo y cuándo (solo administrador). */
export async function obtenerReimpresiones(id: string): Promise<Reimpresion[]> {
  const { data } = await api.get<Reimpresion[]>(`/recibos/${id}/reimpresiones`);
  return data;
}
