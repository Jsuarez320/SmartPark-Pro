import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Clock, Loader2 } from "lucide-react";
import { AvisoImpresion } from "@/shared/components/AvisoImpresion";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { EncabezadoPagina } from "@/shared/components/panel/EncabezadoPagina";
import { EstadoVacio } from "@/shared/components/panel/EstadoVacio";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useAtajosTipo } from "../hooks/useAtajosTipo";
import { useOperacion } from "../hooks/useOperacion";
import { useCajaAbierta, usePatio } from "../hooks/usePatio";
import { PanelPago } from "./PanelPago";
import { ResultadoOperacion } from "./ResultadoOperacion";
import { VehiculosActivos } from "./VehiculosActivos";

const TIPOS = [
  { valor: "carro" as const, etiqueta: "Carro", atajo: "F1" },
  { valor: "moto" as const, etiqueta: "Moto", atajo: "F2" },
];

/**
 * Entrada y salida por horas. Se escribe la placa y Enter: el backend decide.
 * La etiqueta «Ingreso/Salida» es solo una ayuda según los vehículos que hay dentro.
 */
export function ClientesPorHorasPage() {
  const op = useOperacion();
  const { data: cajaAbierta } = useCajaAbierta();
  const { data: patio } = usePatio("");
  const placaRef = useRef<HTMLInputElement>(null);

  const dentro = patio?.find((i) => i.placa === op.placa);
  // En una salida el tipo es el que ya tiene registrado el vehículo.
  const tipo = dentro?.tipoVehiculo ?? op.tipoVehiculo;
  const ocupado = op.enviando && !op.pendiente;
  const incompleta = op.placa.length < 3;

  useAtajosTipo(op.setTipoVehiculo, !op.pendiente && !dentro);

  // Flujo solo con teclado: cuando no hay un cobro abierto ni una operación en curso, el foco es la placa.
  useEffect(() => {
    if (!op.pendiente && !op.enviando) placaRef.current?.focus();
  }, [op.pendiente, op.enviando, op.ultima]);

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Clientes por horas" subtitulo="Solo escribe la placa y presiona Enter: el sistema decide si entra o sale." />

      {cajaAbierta === false && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
          <span>La caja está cerrada. Puedes registrar ingresos, pero no cobrar salidas con valor.</span>
          <Link to="/caja" className="font-semibold underline">
            Abrir caja
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[2fr_3fr]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void op.registrar(undefined, tipo);
          }}
          className="rounded-xl border border-border bg-surface p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="placa" className="text-sm font-semibold text-text-secondary">
              Placa del vehículo
            </label>
            <span
              aria-live="polite"
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                incompleta ? "bg-border-light text-text-secondary" : dentro ? "bg-green-50 text-green-700" : "bg-brand-light text-brand"
              }`}
            >
              {incompleta ? "Esperando placa" : dentro ? "Salida" : "Ingreso"}
            </span>
          </div>
          <Input
            id="placa"
            ref={placaRef}
            value={op.placa}
            onChange={(e) => op.setPlaca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") op.setPlaca("");
            }}
            placeholder="ABC123"
            maxLength={10}
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={ocupado}
            aria-describedby="ayuda-placa"
            className="mt-2 h-11 rounded-lg bg-surface text-base font-bold uppercase tracking-[0.2em] md:text-base"
          />
          <p id="ayuda-placa" className="mt-2 text-xs text-text-muted">
            Escribe la placa y presiona <kbd className="rounded bg-border-light px-1.5 py-0.5 font-mono">Enter</kbd> para procesar y generar el
            recibo.
          </p>

          <span id="etiqueta-tipo" className="mt-4 block text-sm font-semibold text-text-secondary">
            Tipo de vehículo
          </span>
          <div role="radiogroup" aria-labelledby="etiqueta-tipo" className="mt-2 grid grid-cols-2 gap-2">
            {TIPOS.map(({ valor, etiqueta, atajo }) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={tipo === valor}
                title={`Atajo: ${atajo}`}
                onClick={() => op.setTipoVehiculo(valor)}
                disabled={ocupado || Boolean(dentro)}
                className={`h-11 rounded-lg border text-sm font-semibold transition-colors disabled:cursor-not-allowed ${
                  tipo === valor ? "border-brand bg-brand-light text-brand" : "border-border bg-surface text-text-secondary hover:bg-background"
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>

          <Button type="submit" disabled={ocupado || incompleta} className="mt-4 h-10 w-full rounded-lg bg-brand font-semibold text-white hover:bg-brand-hover">
            {ocupado && <Loader2 className="size-4 animate-spin" />}
            {dentro ? "Registrar salida" : "Registrar ingreso"}
          </Button>
        </form>

        <div className="space-y-4">
          {!op.pendiente && <ErrorBanner mensaje={op.error} onCerrar={op.limpiarError} />}
          <AvisoImpresion estado={op.impresion.estado} onReintentar={op.reintentarImpresion} onCerrar={op.impresion.limpiar} />
          {op.ultima ? (
            <ResultadoOperacion resultado={op.ultima} />
          ) : (
            <EstadoVacio
              icono={Clock}
              titulo="Listo para la siguiente placa"
              texto="El sistema detecta automáticamente si el vehículo entra o sale."
              className="min-h-[278px]"
            />
          )}
        </div>
      </div>

      <VehiculosActivos
        vacio={{ titulo: "No hay vehículos activos", texto: "Los vehículos que ingresen aparecerán aquí con su hora de entrada." }}
        onSalida={(i) => void op.registrar(i.placa, i.tipoVehiculo)}
        deshabilitado={op.enviando}
      />

      <PanelPago
        pendiente={op.pendiente}
        procesando={op.enviando}
        error={op.error}
        onConfirmar={(medio, referencia) => void op.confirmarPago(medio, referencia)}
        onCancelar={op.cancelarPago}
      />
    </div>
  );
}
