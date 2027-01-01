import { aPesos } from "@/shared/components/InputPesos";
import type { Tarifa, TarifaInput } from "./tarifas.types";

export type CampoPrecio =
  | "valorHora"
  | "valorBloque15"
  | "mensualidad1Dia"
  | "mensualidad15Dias"
  | "mensualidad1Mes"
  | "mensualidadMedia1Dia"
  | "mensualidadMedia15Dias"
  | "mensualidadMedia1Mes";

export const CAMPOS_CONVENCIONALES: [CampoPrecio, string][] = [
  ["valorHora", "Valor por hora"],
  ["valorBloque15", "Valor por cada 15 minutos"],
];

/** Jornada completa: obligatoria. */
export const CAMPOS_JORNADA_COMPLETA: [CampoPrecio, string][] = [
  ["mensualidad1Dia", "Mensualidad 1 día"],
  ["mensualidad15Dias", "Mensualidad 15 días"],
  ["mensualidad1Mes", "Mensualidad 1 mes"],
];

/** Media jornada: opcional; vacío = sin definir (se cobra como jornada completa). */
export const CAMPOS_MEDIA_JORNADA: [CampoPrecio, string][] = [
  ["mensualidadMedia1Dia", "Mensualidad 1 día"],
  ["mensualidadMedia15Dias", "Mensualidad 15 días"],
  ["mensualidadMedia1Mes", "Mensualidad 1 mes"],
];

const OBLIGATORIOS = [...CAMPOS_CONVENCIONALES, ...CAMPOS_JORNADA_COMPLETA];

export interface Formulario {
  valores: Record<CampoPrecio, string>;
}

const texto = (n: number | null): string => (n === null ? "" : String(n));

export function aFormulario(t: Tarifa): Formulario {
  return {
    valores: {
      valorHora: String(t.valorHora),
      valorBloque15: String(t.valorBloque15),
      mensualidad1Dia: String(t.mensualidad1Dia),
      mensualidad15Dias: String(t.mensualidad15Dias),
      mensualidad1Mes: String(t.mensualidad1Mes),
      mensualidadMedia1Dia: texto(t.mensualidadMedia1Dia ?? null),
      mensualidadMedia15Dias: texto(t.mensualidadMedia15Dias ?? null),
      mensualidadMedia1Mes: texto(t.mensualidadMedia1Mes ?? null),
    },
  };
}

/** Convierte el formulario en lo que espera la API, o devuelve el motivo por el que no se puede guardar. */
export function aInput(f: Formulario): TarifaInput | string {
  const numeros = {} as Record<CampoPrecio, number | null>;
  for (const [clave, etiqueta] of OBLIGATORIOS) {
    const n = aPesos(f.valores[clave]);
    if (n === null || n <= 0) return `Escribe un valor mayor que 0 en «${etiqueta}».`;
    numeros[clave] = n;
  }
  for (const [clave, etiqueta] of CAMPOS_MEDIA_JORNADA) {
    if (f.valores[clave].trim() === "") {
      numeros[clave] = null;
      continue;
    }
    const n = aPesos(f.valores[clave]);
    if (n === null || n <= 0) return `Escribe un valor mayor que 0 en «${etiqueta}» de media jornada, o déjalo vacío.`;
    numeros[clave] = n;
  }
  return numeros as TarifaInput;
}
