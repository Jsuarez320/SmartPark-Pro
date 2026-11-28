import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { InputPesos } from "@/shared/components/InputPesos";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { formatCurrencyCOP, getApiError } from "@/shared/utils/formatters";
import { useFormularioTarifa } from "../hooks/useFormularioTarifa";
import { useTarifasVigentes } from "../hooks/useTarifas";
import { CAMPOS_PRECIO } from "../tarifaFormulario";
import type { Tarifa } from "../tarifas.types";

const CAMPO = "h-10 rounded-lg bg-surface";

function TarjetaVehiculo({ tarifa }: { tarifa: Tarifa }) {
  const { form, cambiar, enviar, guardar, aviso, error } = useFormularioTarifa(tarifa);

  return (
    <form onSubmit={enviar} className="rounded-xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold capitalize text-text-primary">{tarifa.tipo}</h2>
        <span className="text-xs text-text-muted">Hora {formatCurrencyCOP(tarifa.valorHora)}</span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {CAMPOS_PRECIO.map(([clave, etiqueta]) => (
          <div key={clave} className="space-y-1.5">
            <label htmlFor={`${tarifa.tipo}-${clave}`} className="text-sm font-semibold text-text-secondary">
              {etiqueta}
            </label>
            <InputPesos
              id={`${tarifa.tipo}-${clave}`}
              value={form.valores[clave]}
              onChange={(v) => cambiar({ valores: { ...form.valores, [clave]: v } })}
              className={CAMPO}
            />
          </div>
        ))}
        <div className="space-y-1.5">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-text-secondary">
            <Checkbox checked={form.nocturnaActiva} onChange={(e) => cambiar({ nocturnaActiva: e.target.checked })} />
            Hora nocturna
          </label>
          <InputPesos
            value={form.valorHoraNocturna}
            onChange={(v) => cambiar({ valorHoraNocturna: v })}
            disabled={!form.nocturnaActiva}
            aria-label="Valor por hora nocturna"
            className={CAMPO}
          />
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <ErrorBanner mensaje={error} />
        {aviso && (
          <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            {aviso}
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={guardar.isPending} className="rounded-lg bg-brand font-semibold text-white hover:bg-brand-hover">
            {guardar.isPending && <Loader2 className="size-4 animate-spin" />}
            Guardar tarifas
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Precios vigentes de cada tipo de vehículo. */
export function PreciosTab() {
  const { data, isLoading, error } = useTarifasVigentes();
  const ordenadas = [...(data ?? [])].sort((a, b) => a.tipo.localeCompare(b.tipo));

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-border bg-surface px-4 py-3 text-sm text-text-secondary">
        Toda hora iniciada se cobra completa y el máximo por día es el tope de cada 24 horas. Los cambios rigen desde que se guardan; los
        cobros anteriores no cambian.
      </p>

      <ErrorBanner mensaje={error ? getApiError(error, "No se pudieron cargar las tarifas") : null} />
      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-text-muted">
          <Loader2 className="size-4 animate-spin" /> Cargando tarifas...
        </div>
      )}
      {ordenadas.map((t) => (
        <TarjetaVehiculo key={t.tipo} tarifa={t} />
      ))}
    </div>
  );
}
