import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { AvisoImpresion } from "@/shared/components/AvisoImpresion";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { formatDiaLargo } from "@/shared/utils/formatters";
import { normalizarPlaca } from "@/shared/utils/placa";
import { PanelPago, ResultadoOperacion, useOperacion, usePatio } from "@/modules/operaciones";
import { NOMBRE_JORNADA, type Mensualidad } from "../mensualidades.types";
import { EstadoBadge, textoDias } from "./EstadoBadge";

/** Busca por tarjeta o placa exacta. Si hay varias, gana la que no está vencida y vence más tarde. */
function buscarMensualidad(items: Mensualidad[], texto: string): Mensualidad | undefined {
  const tarjeta = texto.trim().toUpperCase();
  const placa = normalizarPlaca(texto);
  if (!placa) return undefined;
  const coincidencias = items
    .filter((m) => m.tarjeta?.toUpperCase() === tarjeta || m.placa === placa || m.placaAlterna === placa)
    .sort((a, b) => b.fechaFin.localeCompare(a.fechaFin));
  return coincidencias.find((m) => m.estado !== "vencida") ?? coincidencias[0];
}

/**
 * Entrada y salida de un cliente con mensualidad: tarjeta (el lector escribe como un teclado) o placa, y Enter.
 * Usa la misma operación que los clientes por horas: el backend decide entrada o salida y si hay cobro.
 */
export function ControlAcceso({ items }: { items: Mensualidad[] }) {
  const op = useOperacion();
  const { data: patio } = usePatio("");
  const [texto, setTexto] = useState("");
  const [elegida, setElegida] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const mensualidad = buscarMensualidad(items, texto);
  const placas = mensualidad ? [mensualidad.placa, mensualidad.placaAlterna].filter((p): p is string => Boolean(p)) : [];
  // Placa escrita; si se leyó la tarjeta, la que esté dentro y, si no hay ninguna, la principal.
  const escrita = placas.find((p) => p === normalizarPlaca(texto));
  const estaDentro = placas.find((p) => patio?.some((i) => i.placa === p));
  const placa = escrita ?? placas.find((p) => p === elegida) ?? estaDentro ?? placas[0];
  const dentro = patio?.find((i) => i.placa === placa);

  useEffect(() => {
    if (op.ultima) {
      setTexto("");
      setElegida(null);
    }
  }, [op.ultima]);

  useEffect(() => {
    if (!op.pendiente && !op.enviando) inputRef.current?.focus();
  }, [op.pendiente, op.enviando, op.ultima]);

  const cambiar = (valor: string) => {
    setTexto(valor.toUpperCase());
    setElegida(null);
    op.limpiarError();
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mensualidad || !placa) return;
    void op.registrar(placa, dentro?.tipoVehiculo ?? mensualidad.tipoVehiculo);
  };

  return (
    <section className="space-y-3" aria-label="Control de acceso de mensualidades">
      <form onSubmit={enviar} className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-text-primary">Control de acceso de mensualidades</h2>
            <p className="text-xs text-text-muted">Tarjeta o placa · Enter para registrar entrada o salida.</p>
          </div>
          <span
            aria-live="polite"
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              !mensualidad ? "bg-border-light text-text-secondary" : dentro ? "bg-green-50 text-green-700" : "bg-brand-light text-brand"
            }`}
          >
            {!mensualidad ? "Esperando" : dentro ? "Salida" : "Ingreso"}
          </span>
        </div>

        <Input
          ref={inputRef}
          value={texto}
          onChange={(e) => cambiar(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") cambiar("");
          }}
          placeholder="ABC123"
          aria-label="Tarjeta o placa"
          maxLength={32}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          disabled={op.enviando}
          className="mt-3 h-11 rounded-lg bg-surface font-semibold uppercase tracking-widest"
        />

        <div aria-live="polite" className="mt-3 rounded-lg border border-dashed border-border bg-background p-4 text-sm text-text-secondary">
          {mensualidad ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-text-primary">{mensualidad.cliente}</strong>
                <EstadoBadge estado={mensualidad.estado} sinGracia={mensualidad.pendientePago} />
              </div>
              <p>
                Tipo <strong className="text-text-primary">Mensualidad</strong> · <span className="capitalize">{mensualidad.tipoVehiculo}</span> · Placa{" "}
                <strong className="font-mono text-text-primary">{placa}</strong> · Jornada {NOMBRE_JORNADA[mensualidad.jornada].toLowerCase()}
              </p>
              <p>
                Hasta {formatDiaLargo(mensualidad.fechaFin)} · <strong className="text-text-primary">{textoDias(mensualidad.diasRestantes)}</strong>
              </p>
              {mensualidad.estado === "vencida" && (
                <p className="font-semibold text-destructive">Mensualidad vencida: se cobrará por horas.</p>
              )}
              {mensualidad.estado === "programada" && (
                <p className="font-semibold text-blue-700">Todavía no está activa: por ahora se cobra por horas.</p>
              )}
              {mensualidad.estado === "pendiente_pago" && (
                <p className="font-semibold text-orange-700">Tiene un pago pendiente: recuérdale que debe renovar.</p>
              )}
              {!escrita && placas.length > 1 && (
                <div role="radiogroup" aria-label="Placa que ingresa o sale" className="flex gap-2">
                  {placas.map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={p === placa}
                      onClick={() => setElegida(p)}
                      className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold ${
                        p === placa ? "border-brand bg-brand-light text-brand" : "border-border bg-surface"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : texto.trim() ? (
            <p>No hay ninguna mensualidad con esa tarjeta o placa.</p>
          ) : (
            <p>Escanea la tarjeta o escribe la placa para consultar la mensualidad.</p>
          )}
        </div>

        <Button type="submit" disabled={!mensualidad || op.enviando} className="mt-3 h-10 w-full rounded-lg bg-brand font-semibold text-white hover:bg-brand-hover">
          {op.enviando && <Loader2 className="size-4 animate-spin" />}
          {!mensualidad ? "Esperando placa" : dentro ? "Registrar salida" : "Registrar ingreso"}
        </Button>
      </form>

      {!op.pendiente && <ErrorBanner mensaje={op.error} onCerrar={op.limpiarError} />}
      <AvisoImpresion estado={op.impresion.estado} onReintentar={op.reintentarImpresion} onCerrar={op.impresion.limpiar} />
      {op.ultima && <ResultadoOperacion resultado={op.ultima} />}

      <PanelPago
        pendiente={op.pendiente}
        procesando={op.enviando}
        error={op.error}
        onConfirmar={(medio, referencia) => void op.confirmarPago(medio, referencia)}
        onCancelar={op.cancelarPago}
      />
    </section>
  );
}
