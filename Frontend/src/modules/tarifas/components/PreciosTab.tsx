import { Loader2, Sun, Sunrise } from "lucide-react";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { InputPesos } from "@/shared/components/InputPesos";
import { Button } from "@/shared/components/ui/button";
import { getApiError } from "@/shared/utils/formatters";
import { useFormularioTarifa } from "../hooks/useFormularioTarifa";
import { useTarifasVigentes } from "../hooks/useTarifas";
import { CAMPOS_CONVENCIONALES, CAMPOS_JORNADA_COMPLETA, CAMPOS_MEDIA_JORNADA, type CampoPrecio } from "../tarifaFormulario";
import type { Tarifa } from "../tarifas.types";

const CAMPO = "h-10 rounded-lg bg-surface text-right";

interface ColumnaProps {
  titulo: string;
  subtitulo?: string;
  icono: React.ReactNode;
  claseFondo: string;
  claseTitulo: string;
  campos: [CampoPrecio, string][];
  prefijoId: string;
  valores: Record<CampoPrecio, string>;
  onCambio: (clave: CampoPrecio, valor: string) => void;
  placeholder?: string;
}

/** Una modalidad de mensualidad con sus tres precios. */
function ColumnaMensualidad({ titulo, subtitulo, icono, claseFondo, claseTitulo, campos, prefijoId, valores, onCambio, placeholder }: ColumnaProps) {
  return (
    <div className={`rounded-xl border p-4 ${claseFondo}`}>
      <div className="flex items-center gap-2">
        <span className={claseTitulo}>{icono}</span>
        <div>
          <p className={`text-sm font-bold leading-tight ${claseTitulo}`}>{titulo}</p>
          {subtitulo && <p className="text-xs leading-tight text-text-muted">{subtitulo}</p>}
        </div>
      </div>
      <div className="mt-3 space-y-2.5">
        {campos.map(([clave, etiqueta]) => (
          <div key={clave} className="flex items-center justify-between gap-3">
            <label htmlFor={`${prefijoId}-${clave}`} className="text-sm text-text-secondary">
              {etiqueta}
            </label>
            <div className="w-36 shrink-0">
              <InputPesos
                id={`${prefijoId}-${clave}`}
                value={valores[clave]}
                onChange={(v) => onCambio(clave, v)}
                sufijo="COP"
                placeholder={placeholder}
                className={CAMPO}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TarjetaVehiculo({ tarifa }: { tarifa: Tarifa }) {
  const { form, cambiar, enviar, guardar, aviso, error } = useFormularioTarifa(tarifa);
  const onCambio = (clave: CampoPrecio, valor: string) => cambiar({ valores: { ...form.valores, [clave]: valor } });

  return (
    <form onSubmit={enviar} className="rounded-xl border border-border bg-surface p-5">
      <h2 className="text-base font-bold capitalize text-text-primary">{tarifa.tipo}</h2>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {CAMPOS_CONVENCIONALES.map(([clave, etiqueta]) => (
          <div key={clave} className="space-y-1.5">
            <label htmlFor={`${tarifa.tipo}-${clave}`} className="text-sm font-semibold text-text-secondary">
              {etiqueta}
            </label>
            <InputPesos
              id={`${tarifa.tipo}-${clave}`}
              value={form.valores[clave]}
              onChange={(v) => onCambio(clave, v)}
              sufijo="COP"
              className={CAMPO}
            />
          </div>
        ))}
      </div>

      <p className="mt-5 text-xs font-semibold text-text-muted">Mensualidades</p>
      <div className="mt-2 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <ColumnaMensualidad
          titulo="Jornada completa"
          icono={<Sun className="size-4" />}
          claseFondo="border-brand/20 bg-brand-light"
          claseTitulo="text-brand"
          campos={CAMPOS_JORNADA_COMPLETA}
          prefijoId={tarifa.tipo}
          valores={form.valores}
          onCambio={onCambio}
        />
        <ColumnaMensualidad
          titulo="Media jornada"
          icono={<Sunrise className="size-4" />}
          claseFondo="border-border bg-muted"
          claseTitulo="text-text-secondary"
          campos={CAMPOS_MEDIA_JORNADA}
          prefijoId={tarifa.tipo}
          valores={form.valores}
          onCambio={onCambio}
          placeholder="Sin definir"
        />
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
            Guardar tarifas de {tarifa.tipo}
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
        Cada hora completa se cobra al valor por hora y la fracción restante por bloques de 15 minutos iniciados (4 bloques equivalen a una
        hora). La tarifa es la misma todos los días. Los cambios rigen desde que se guardan; los cobros anteriores no cambian. La media
        jornada (mañana o tarde) sin precio definido se cobra como jornada completa.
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
