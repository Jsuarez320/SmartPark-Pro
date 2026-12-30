import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Loader2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Campo, ErrorBanner } from "@/shared/components/ErrorBanner";
import { InputPesos, aPesos } from "@/shared/components/InputPesos";
import { Modal } from "@/shared/components/Modal";
import type { MedioPago } from "@/shared/types/recibo";
import { getApiError } from "@/shared/utils/formatters";
import { useRegistrarMovimientoManual } from "../hooks/useCaja";

const MEDIOS: { valor: MedioPago; etiqueta: string }[] = [
  { valor: "efectivo", etiqueta: "Efectivo" },
  { valor: "transferencia", etiqueta: "Transferencia" },
];

/** Registra un ingreso o un retiro manual de dinero con su motivo. Queda en el historial y en el cierre. */
export function ModalMovimientoCaja({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tipo, setTipo] = useState<"ingreso" | "retiro">("retiro");
  const [medio, setMedio] = useState<MedioPago>("efectivo");
  const [monto, setMonto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const registrar = useRegistrarMovimientoManual();

  const cerrar = () => {
    setMonto("");
    setMotivo("");
    setErrorLocal(null);
    registrar.reset();
    onClose();
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const valor = aPesos(monto);
    if (valor === null || valor <= 0) return setErrorLocal("Escribe un valor mayor que 0.");
    if (!motivo.trim()) return setErrorLocal("Escribe el motivo del movimiento.");
    setErrorLocal(null);
    registrar.mutate({ tipo, medio, monto: valor, motivo: motivo.trim() }, { onSuccess: cerrar });
  };

  return (
    <Modal open={open} onClose={cerrar} titulo="Movimiento de caja" descripcion="Registra dinero que entra o sale de la caja y que no viene de un cobro.">
      <form onSubmit={enviar} className="space-y-4">
        <div role="radiogroup" aria-label="Tipo de movimiento" className="grid grid-cols-2 gap-2">
          {[
            { valor: "ingreso" as const, etiqueta: "Ingreso", Icono: ArrowDownToLine },
            { valor: "retiro" as const, etiqueta: "Retiro", Icono: ArrowUpFromLine },
          ].map(({ valor, etiqueta, Icono }) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={tipo === valor}
              onClick={() => setTipo(valor)}
              className={`flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition-colors ${
                tipo === valor ? "border-brand bg-brand-light text-brand" : "border-border bg-surface text-text-secondary hover:bg-background"
              }`}
            >
              <Icono className="size-4" /> {etiqueta}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo etiqueta="Valor">
            <InputPesos value={monto} onChange={setMonto} placeholder="0" autoFocus className="h-11 font-bold" />
          </Campo>
          <Campo etiqueta="Medio">
            <select
              value={medio}
              onChange={(e) => setMedio(e.target.value as MedioPago)}
              className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {MEDIOS.map((m) => (
                <option key={m.valor} value={m.valor}>
                  {m.etiqueta}
                </option>
              ))}
            </select>
          </Campo>
        </div>

        <Campo etiqueta="Motivo" ayuda="Obligatorio. Aparece en el cierre de caja.">
          <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={140} className="h-11" />
        </Campo>

        <ErrorBanner mensaje={errorLocal ?? (registrar.isError ? getApiError(registrar.error, "No se pudo registrar el movimiento") : null)} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={cerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={registrar.isPending} className="gap-2 bg-brand font-semibold text-white hover:bg-brand-hover">
            {registrar.isPending && <Loader2 className="size-4 animate-spin" />}
            Registrar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
