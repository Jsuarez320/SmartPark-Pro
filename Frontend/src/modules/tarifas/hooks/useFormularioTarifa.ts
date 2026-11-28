import { useEffect, useState } from "react";
import { getApiError } from "@/shared/utils/formatters";
import { aFormulario, aInput, type Formulario } from "../tarifaFormulario";
import type { Tarifa } from "../tarifas.types";
import { useGuardarTarifa } from "./useTarifas";

/** Edición de los precios de un tipo de vehículo. Guardar crea una versión nueva. */
export function useFormularioTarifa(tarifa: Tarifa) {
  const [form, setForm] = useState<Formulario>(() => aFormulario(tarifa));
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const guardar = useGuardarTarifa();

  const modificado = JSON.stringify(form) !== JSON.stringify(aFormulario(tarifa));

  // Al llegar una versión nueva, el formulario parte de sus valores.
  useEffect(() => {
    setForm(aFormulario(tarifa));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarifa.id]);

  const cambiar = (parcial: Partial<Formulario>) => {
    setAviso(null);
    setErrorLocal(null);
    guardar.reset();
    setForm((f) => ({ ...f, ...parcial }));
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(null);
    const input = aInput(form);
    if (typeof input === "string") {
      setErrorLocal(input);
      return;
    }
    if (!modificado) {
      setAviso("No hay cambios por guardar.");
      return;
    }
    guardar.mutate(
      { tipo: tarifa.tipo, tarifa: input },
      { onSuccess: () => setAviso("Nueva versión guardada. Rige desde ahora; los cobros anteriores no cambian.") },
    );
  };

  return {
    form,
    cambiar,
    enviar,
    guardar,
    aviso,
    error: errorLocal ?? (guardar.isError ? getApiError(guardar.error, "No se pudo guardar la tarifa") : null),
  };
}
