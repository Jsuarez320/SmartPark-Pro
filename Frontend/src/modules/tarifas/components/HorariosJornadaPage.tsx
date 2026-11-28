import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { EncabezadoPagina } from "@/shared/components/panel/EncabezadoPagina";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { getApiError } from "@/shared/utils/formatters";
import { useConfiguracionCobro, useGuardarConfiguracion } from "../hooks/useTarifas";
import type { ConfiguracionCobro } from "../tarifas.types";

const JORNADAS = [
  { titulo: "Mañana", desde: "jornadaMananaInicio", hasta: "jornadaMananaFin" },
  { titulo: "Tarde", desde: "jornadaTardeInicio", hasta: "jornadaTardeFin" },
] as const;

type Campo = (typeof JORNADAS)[number]["desde" | "hasta"];
type Borrador = Pick<ConfiguracionCobro, Campo>;

const aBorrador = (c: ConfiguracionCobro): Borrador => ({
  jornadaMananaInicio: c.jornadaMananaInicio,
  jornadaMananaFin: c.jornadaMananaFin,
  jornadaTardeInicio: c.jornadaTardeInicio,
  jornadaTardeFin: c.jornadaTardeFin,
});

/** Franjas de las mensualidades de mañana y tarde. La jornada completa no tiene restricción de horario. */
export function HorariosJornadaPage() {
  const { data, isLoading, error } = useConfiguracionCobro();
  const guardar = useGuardarConfiguracion();
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (data) setBorrador(aBorrador(data));
  }, [data]);

  const limpiar = () => {
    setAviso(null);
    guardar.reset();
  };

  const restaurar = () => {
    limpiar();
    if (data) setBorrador(aBorrador(data));
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !borrador) return;
    limpiar();
    // Solo se envía lo que cambió.
    const cambios = Object.fromEntries(
      Object.entries(borrador).filter(([clave, valor]) => valor !== data[clave as Campo]),
    ) as Partial<Borrador>;
    if (Object.keys(cambios).length === 0) {
      setAviso("No hay cambios por guardar.");
      return;
    }
    guardar.mutate(cambios, { onSuccess: () => setAviso("Horarios guardados.") });
  };

  const mensajeError = guardar.isError
    ? getApiError(guardar.error, "No se pudieron guardar los horarios")
    : error
      ? getApiError(error, "No se pudieron cargar los horarios")
      : null;

  return (
    <div className="space-y-5">
      <EncabezadoPagina
        titulo="Horarios de jornada"
        subtitulo="Define las franjas de las mensualidades. Determinan a qué horas puede entrar cada jornada sin cobro."
      />

      <ErrorBanner mensaje={mensajeError} />
      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-text-muted">
          <Loader2 className="size-4 animate-spin" /> Cargando horarios...
        </div>
      )}

      {data && borrador && (
        <form onSubmit={enviar} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {JORNADAS.map((j) => (
              <fieldset key={j.titulo} className="rounded-xl border border-border bg-surface p-5">
                <legend className="sr-only">{j.titulo}</legend>
                <p aria-hidden className="text-sm font-bold text-text-primary">
                  {j.titulo}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {(["desde", "hasta"] as const).map((extremo) => (
                    <label key={extremo} className="space-y-1.5">
                      <span className="text-sm font-semibold capitalize text-text-secondary">{extremo}</span>
                      <Input
                        type="time"
                        required
                        value={borrador[j[extremo]]}
                        onChange={(e) => {
                          limpiar();
                          setBorrador({ ...borrador, [j[extremo]]: e.target.value });
                        }}
                        className="h-10 rounded-lg bg-surface"
                      />
                    </label>
                  ))}
                </div>
                <p className="mt-3 rounded-lg bg-background px-3 py-2 text-xs text-text-muted">
                  Jornada actual: {data[j.desde]} - {data[j.hasta]}
                </p>
              </fieldset>
            ))}

            <div className="flex flex-col rounded-xl border border-border bg-surface p-5">
              <p className="text-sm font-bold text-text-primary">Jornada completa</p>
              <p className="mt-4 flex-1 text-sm text-text-muted">Puede entrar y salir a cualquier hora, por eso no tiene franja que configurar.</p>
              <p className="mt-3 rounded-lg bg-background px-3 py-2 text-xs text-text-muted">Sin restricción de horario</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-text-muted" role="status">
              {aviso ?? "Los horarios se aplican a las mensualidades nuevas y a las existentes."}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={restaurar} className="rounded-lg border-border bg-surface font-semibold hover:bg-background">
                Restaurar
              </Button>
              <Button type="submit" disabled={guardar.isPending} className="rounded-lg bg-brand font-semibold text-white hover:bg-brand-hover">
                {guardar.isPending && <Loader2 className="size-4 animate-spin" />}
                Guardar horarios
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
