import { formatCurrencyCOP } from "@/shared/utils/formatters";
import type { CobroOperacion } from "../operaciones.types";

/** Detalle del cobro por horas: horas completas y bloques de 15 minutos de la fracción. */
export function DesgloseCobro({ cobro }: { cobro: CobroOperacion }) {
  return (
    <div className="space-y-1 rounded-lg border border-border-light bg-background p-3 text-sm text-text-secondary">
      {cobro.horasCobradas > 0 && (
        <div className="flex justify-between">
          <span>
            {cobro.horasCobradas} h × {formatCurrencyCOP(cobro.valorHora)}
          </span>
          <span>{formatCurrencyCOP(cobro.horasCobradas * cobro.valorHora)}</span>
        </div>
      )}
      {cobro.bloquesCobrados > 0 && (
        <div className="flex justify-between">
          <span>
            {cobro.bloquesCobrados} × 15 min × {formatCurrencyCOP(cobro.valorBloque)}
          </span>
          <span>{formatCurrencyCOP(cobro.bloquesCobrados * cobro.valorBloque)}</span>
        </div>
      )}
    </div>
  );
}
