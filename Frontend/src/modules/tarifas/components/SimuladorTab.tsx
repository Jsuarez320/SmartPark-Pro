import { useState } from "react";
import { Calculator, Loader2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Campo, ErrorBanner } from "@/shared/components/ErrorBanner";
import { formatCurrencyCOP, formatDuracion, getApiError } from "@/shared/utils/formatters";
import { useSimularCobro } from "../hooks/useTarifas";
import type { TipoVehiculo } from "../tarifas.types";

/** "2026-11-23T10:00" (hora local del equipo) → ISO con zona horaria. */
const aISO = (local: string) => new Date(local).toISOString();

export function SimuladorTab() {
  const [tipo, setTipo] = useState<TipoVehiculo>("carro");
  const [entrada, setEntrada] = useState("");
  const [salida, setSalida] = useState("");
  const simular = useSimularCobro();

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    simular.mutate({ tipo, entrada: aISO(entrada), salida: salida ? aISO(salida) : undefined });
  };

  const r = simular.data;

  return (
    <div className="space-y-6">
      <form onSubmit={enviar} className="rounded-xl border border-border bg-surface p-5">
        <h3 className="text-lg font-bold text-text-primary">Simulador de cobro</h3>
        <p className="mb-4 text-sm text-text-muted">
          Calcula cuánto se cobraría por una estadía con las tarifas vigentes en la hora de salida. No guarda nada.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Campo etiqueta="Tipo de vehículo">
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoVehiculo)}
              className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="carro">Carro</option>
              <option value="moto">Moto</option>
            </select>
          </Campo>
          <Campo etiqueta="Entrada">
            <Input type="datetime-local" value={entrada} onChange={(e) => setEntrada(e.target.value)} required className="h-11" />
          </Campo>
          <Campo etiqueta="Salida" ayuda="Vacío = ahora (hora del servidor).">
            <Input type="datetime-local" value={salida} onChange={(e) => setSalida(e.target.value)} className="h-11" />
          </Campo>
        </div>
        <div className="mt-4 flex justify-end">
          <Button type="submit" disabled={!entrada || simular.isPending} className="gap-2 bg-brand font-semibold text-white hover:bg-brand-hover">
            {simular.isPending ? <Loader2 className="size-4 animate-spin" /> : <Calculator className="size-4" />}
            Simular
          </Button>
        </div>
      </form>

      <ErrorBanner mensaje={simular.isError ? getApiError(simular.error, "No se pudo simular el cobro") : null} />

      {r && (
        <section className="rounded-xl border border-border bg-surface p-5" aria-live="polite">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm text-text-muted">Total a cobrar</p>
              <p className="text-4xl font-bold text-text-primary">{formatCurrencyCOP(r.total)}</p>
            </div>
            <div className="text-right text-sm text-text-muted">
              <p>Permanencia: {formatDuracion(r.minutosTotales)}</p>
              <p>Cobrado: {formatDuracion(r.minutosCobrados)}</p>
            </div>
          </div>
          {r.total === 0 && <p className="mt-3 text-sm text-text-muted">Dentro del tiempo de gracia: no se cobra.</p>}
          {r.total > 0 && (
            <div className="mt-4 space-y-1 rounded-lg border border-border-light bg-background p-3 text-sm text-text-secondary">
              {r.horasCobradas > 0 && (
                <div className="flex justify-between">
                  <span>
                    {r.horasCobradas} h × {formatCurrencyCOP(r.valorHora)}
                  </span>
                  <span>{formatCurrencyCOP(r.horasCobradas * r.valorHora)}</span>
                </div>
              )}
              {r.bloquesCobrados > 0 && (
                <div className="flex justify-between">
                  <span>
                    {r.bloquesCobrados} × 15 min × {formatCurrencyCOP(r.valorBloque)}
                  </span>
                  <span>{formatCurrencyCOP(r.bloquesCobrados * r.valorBloque)}</span>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
