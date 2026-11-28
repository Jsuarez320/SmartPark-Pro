import { useEffect } from "react";
import type { TipoVehiculo } from "../operaciones.types";

/** F1 elige Carro y F2 Moto. Se desactiva mientras hay un diálogo abierto o el tipo ya está fijado. */
export function useAtajosTipo(onTipo: (tipo: TipoVehiculo) => void, activos: boolean) {
  useEffect(() => {
    if (!activos) return;
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === "F1") {
        e.preventDefault();
        onTipo("carro");
      } else if (e.key === "F2") {
        e.preventDefault();
        onTipo("moto");
      }
    };
    document.addEventListener("keydown", alPulsar);
    return () => document.removeEventListener("keydown", alPulsar);
  }, [activos, onTipo]);
}
