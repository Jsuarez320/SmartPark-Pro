import { useState } from "react";
import { useImprimirRecibo } from "@/shared/printing/useImprimirRecibo";
import type { Mensualidad, RespuestaMensualidad } from "../mensualidades.types";

/** Qué diálogo de mensualidades está abierto y el resultado del último cobro. */
export function useGestionMensualidades() {
  const [nueva, setNueva] = useState(false);
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [renovando, setRenovando] = useState<Mensualidad | null>(null);
  const [editando, setEditando] = useState<Mensualidad | null>(null);
  const [ultima, setUltima] = useState<RespuestaMensualidad | null>(null);
  const impresion = useImprimirRecibo();

  return {
    nueva,
    detalleId,
    renovando,
    editando,
    ultima,
    impresion,
    abrirNueva: () => setNueva(true),
    cerrarNueva: () => setNueva(false),
    verDetalle: setDetalleId,
    cerrarDetalle: () => setDetalleId(null),
    renovar: (m: Mensualidad | null) => {
      setDetalleId(null);
      setRenovando(m);
    },
    editar: (m: Mensualidad | null) => {
      setDetalleId(null);
      setEditando(m);
    },
    /** Registrar o renovar cobran: se muestra el resultado y se imprime el recibo del pago. */
    alCobrar: (respuesta: RespuestaMensualidad) => {
      setNueva(false);
      setRenovando(null);
      setDetalleId(null);
      setUltima(respuesta);
      void impresion.imprimir(respuesta.recibo);
    },
    cerrarAviso: () => setUltima(null),
  };
}

export type GestionMensualidades = ReturnType<typeof useGestionMensualidades>;
