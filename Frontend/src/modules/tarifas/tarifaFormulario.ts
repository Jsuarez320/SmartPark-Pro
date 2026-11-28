import { aPesos } from "@/shared/components/InputPesos";
import type { Tarifa, TarifaInput } from "./tarifas.types";

export type CampoPrecio =
  | "valorHora"
  | "valorDia"
  | "valorHoraFestivo"
  | "valorDiaFestivo"
  | "mensualidad1Dia"
  | "mensualidad15Dias"
  | "mensualidad1Mes";

export const CAMPOS_PRECIO: [CampoPrecio, string][] = [
  ["valorHora", "Valor por hora"],
  ["valorDia", "Máximo por día"],
  ["valorHoraFestivo", "Hora domingo o festivo"],
  ["valorDiaFestivo", "Máximo domingo o festivo"],
  ["mensualidad1Dia", "Mensualidad 1 día"],
  ["mensualidad15Dias", "Mensualidad 15 días"],
  ["mensualidad1Mes", "Mensualidad 1 mes"],
];

export interface Formulario {
  valores: Record<CampoPrecio, string>;
  nocturnaActiva: boolean;
  valorHoraNocturna: string;
}

export function aFormulario(t: Tarifa): Formulario {
  return {
    valores: {
      valorHora: String(t.valorHora),
      valorDia: String(t.valorDia),
      valorHoraFestivo: String(t.valorHoraFestivo),
      valorDiaFestivo: String(t.valorDiaFestivo),
      mensualidad1Dia: String(t.mensualidad1Dia),
      mensualidad15Dias: String(t.mensualidad15Dias),
      mensualidad1Mes: String(t.mensualidad1Mes),
    },
    nocturnaActiva: t.nocturnaActiva,
    valorHoraNocturna: t.valorHoraNocturna == null ? "" : String(t.valorHoraNocturna),
  };
}

/** Convierte el formulario en lo que espera la API, o devuelve el motivo por el que no se puede guardar. */
export function aInput(f: Formulario): TarifaInput | string {
  const numeros = {} as Record<CampoPrecio, number>;
  for (const [clave, etiqueta] of CAMPOS_PRECIO) {
    const n = aPesos(f.valores[clave]);
    if (n === null || n <= 0) return `Escribe un valor mayor que 0 en «${etiqueta}».`;
    numeros[clave] = n;
  }
  let nocturna: number | null = null;
  if (f.nocturnaActiva) {
    nocturna = aPesos(f.valorHoraNocturna);
    if (nocturna === null || nocturna <= 0) return "Escribe el valor por hora nocturna para activar la tarifa nocturna.";
  }
  return { ...numeros, nocturnaActiva: f.nocturnaActiva, valorHoraNocturna: nocturna };
}
