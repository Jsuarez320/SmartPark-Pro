/** Fechas como texto AAAA-MM-DD (sin zona horaria), igual que las reglas del backend. */

export const MESES_LARGOS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

const dos = (n: number) => String(n).padStart(2, "0");
export const aIso = (anio: number, mes0: number, dia: number) => `${anio}-${dos(mes0 + 1)}-${dos(dia)}`;

/** Hoy en Colombia, que es el día con el que el servidor calcula las vigencias. */
export function hoyColombia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
}

const partes = (iso: string): [number, number, number] => {
  const [a, m, d] = iso.split("-").map(Number);
  return [a!, m! - 1, d!];
};

const diasDelMes = (anio: number, mes0: number) => new Date(anio, mes0 + 1, 0).getDate();

/** Suma días corridos. */
export function sumarDias(iso: string, dias: number): string {
  const [a, m, d] = partes(iso);
  const f = new Date(a, m, d + dias);
  return aIso(f.getFullYear(), f.getMonth(), f.getDate());
}

/**
 * Último día (incluido) del periodo que empieza en `inicio`. Misma regla que el backend:
 * 1 día = el mismo día; 15 días = 15 corridos contando el de inicio; 1 mes = hasta la víspera de
 * la misma fecha del mes siguiente (31-ene + 1 mes → 27-feb).
 */
export function calcularFin(inicio: string, periodo: "1_dia" | "15_dias" | "1_mes"): string {
  if (periodo === "1_dia") return inicio;
  if (periodo === "15_dias") return sumarDias(inicio, 14);
  const [a, m, d] = partes(inicio);
  const destino = m + 1;
  const anio = a + Math.floor(destino / 12);
  const mes = destino % 12;
  return sumarDias(aIso(anio, mes, Math.min(d, diasDelMes(anio, mes))), -1);
}
