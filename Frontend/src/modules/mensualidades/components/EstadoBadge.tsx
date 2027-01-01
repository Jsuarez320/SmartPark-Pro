import type { EstadoMensualidad } from "../mensualidades.types";

const ESTILOS: Record<EstadoMensualidad, { texto: string; clase: string }> = {
  vigente: { texto: "Activa", clase: "bg-green-50 text-green-700" },
  por_vencer: { texto: "Por vencer", clase: "bg-amber-50 text-amber-700" },
  pendiente_pago: { texto: "Pendiente de pago", clase: "bg-orange-50 text-orange-700" },
  vencida: { texto: "Vencida", clase: "bg-red-50 text-red-700" },
  programada: { texto: "Programada", clase: "bg-blue-50 text-blue-700" },
};

/** `sinGracia`: venció después de haber usado el periodo de gracia de un pago pendiente. */
export function EstadoBadge({ estado, sinGracia = false }: { estado: EstadoMensualidad; sinGracia?: boolean }) {
  const { texto, clase } = ESTILOS[estado];
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${clase}`}>
      {estado === "vencida" && sinGracia ? "Vencida (sin gracia)" : texto}
    </span>
  );
}

/** "Vence hoy", "Faltan 3 días", "Venció hace 2 días". */
export function textoDias(dias: number): string {
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  if (dias > 1) return `Faltan ${dias} días`;
  return dias === -1 ? "Venció ayer" : `Venció hace ${-dias} días`;
}
