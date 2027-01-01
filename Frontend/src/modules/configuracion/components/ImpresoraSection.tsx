import { useEffect, useState } from "react";
import { Loader2, Printer, Save } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { usePrinter } from "@/shared/printing/usePrinter";
import { CHARACTER_SETS_SUGERIDOS } from "@/shared/printing/types";
import { useEmpleados } from "../hooks/useEmpleados";
import type { ModoImpresion, PrinterConfig } from "@/shared/printing/types";

const CLASE_TEXTAREA =
  "flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

/** El texto de los recibos va siempre en mayúsculas (el servicio también lo fuerza al guardar). */
const mayus = (t: string): string => t.toLocaleUpperCase("es-CO");

const AUTOMATICO = "__automatico__";

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-text-secondary">{etiqueta}</label>
      {children}
    </div>
  );
}

export function ImpresoraSection() {
  const {
    disponible,
    config,
    cargando,
    ocupado,
    error,
    limpiarError,
    impresoras,
    listarImpresoras,
    guardarConfig,
    imprimirPrueba,
  } = usePrinter();
  const empleados = useEmpleados();
  const [borrador, setBorrador] = useState<PrinterConfig | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (config) setBorrador(config);
  }, [config]);

  useEffect(() => {
    void listarImpresoras();
  }, [listarImpresoras]);

  // Si la impresora guardada ya no está instalada, se muestra igual para poder avisar de ello.
  const opcionesImpresora =
    borrador?.impresora && !impresoras.includes(borrador.impresora)
      ? [borrador.impresora, ...impresoras]
      : impresoras;

  // Si el cajero guardado ya no es un empleado activo, se muestra igual para poder cambiarlo.
  const cajero = borrador?.cajero ?? null;
  const listaEmpleados = (empleados.data ?? []).map((e) => ({ id: e.id, nombre: `${e.nombre} ${e.apellido}`.trim() }));
  if (cajero && !listaEmpleados.some((e) => e.id === cajero.usuarioId)) {
    listaEmpleados.unshift({ id: cajero.usuarioId, nombre: cajero.nombre });
  }
  const elegirCajero = (id: string) =>
    cambiar({ cajero: id === AUTOMATICO ? null : { usuarioId: id, nombre: listaEmpleados.find((e) => e.id === id)!.nombre } });

  const modificado = borrador !== null && config !== null && JSON.stringify(borrador) !== JSON.stringify(config);

  const cambiar = (parcial: Partial<PrinterConfig>) => {
    setAviso(null);
    limpiarError();
    setBorrador((b) => (b ? { ...b, ...parcial } : b));
  };
  const cambiarEncabezado = (parcial: Partial<PrinterConfig["encabezado"]>) =>
    cambiar({ encabezado: { ...borrador!.encabezado, ...parcial } });

  const guardar = async () => {
    if (!borrador) return;
    setAviso((await guardarConfig(borrador)) ? "Configuración de impresora guardada." : null);
  };
  const probar = async (accion: () => Promise<boolean>, mensaje: string) => {
    setAviso(null);
    if (await accion()) setAviso(mensaje);
  };

  // En modo USB, "ok" solo significa que Windows encoló el trabajo (ver usbSpoolerProvider).
  const mensajeOk = (base: string) =>
    config?.modo === "usb" ? `${base} enviada a la impresora (RAW).` : `${base} guardada en el archivo de volcado.`;

  return (
    <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-6">
        <Printer className="size-5 text-brand" />
        <h2 className="text-xl font-bold text-brand">Impresora</h2>
      </div>

      {!disponible ? (
        <p className="text-sm text-text-muted">
          La configuración de la impresora solo está disponible en la aplicación de escritorio.
        </p>
      ) : cargando || !borrador ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-text-muted">
          <Loader2 className="size-4 animate-spin" /> Cargando configuración...
        </div>
      ) : (
        <div className="space-y-6">
          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
              {error}
            </div>
          )}
          {aviso && (
            <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">{aviso}</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Campo etiqueta="Modo">
              <Select value={borrador.modo} onValueChange={(v) => cambiar({ modo: v as ModoImpresion })}>
                <SelectTrigger className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="usb">USB (impresora)</SelectItem>
                  <SelectItem value="dump">Solo archivo (pruebas)</SelectItem>
                </SelectContent>
              </Select>
            </Campo>
            <Campo etiqueta="Impresora instalada">
              <Select
                value={borrador.impresora || undefined}
                onValueChange={(v) => cambiar({ impresora: v })}
                disabled={borrador.modo !== "usb"}
              >
                <SelectTrigger className="h-11">
                  <SelectValue placeholder="Selecciona una impresora" />
                </SelectTrigger>
                <SelectContent>
                  {opcionesImpresora.map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo etiqueta="Juego de caracteres">
              <Select value={borrador.characterSet} onValueChange={(v) => cambiar({ characterSet: v })}>
                <SelectTrigger className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CHARACTER_SETS_SUGERIDOS.map((c) => (
                    <SelectItem key={c.valor} value={c.valor}>
                      {c.etiqueta}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
          </div>

          <label className="flex items-center gap-2 text-sm text-text-secondary">
            <Checkbox checked={borrador.abrirCajon} onChange={(e) => cambiar({ abrirCajon: e.target.checked })} />
            Abrir cajón monedero al imprimir
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Campo etiqueta="Nombre del parqueadero">
              <Input
                value={borrador.encabezado.nombre}
                maxLength={48}
                onChange={(e) => cambiarEncabezado({ nombre: mayus(e.target.value) })}
                className="h-11"
              />
            </Campo>
            <Campo etiqueta="Titular / propietario (opcional)">
              <Input
                value={borrador.encabezado.titular ?? ""}
                maxLength={48}
                onChange={(e) => cambiarEncabezado({ titular: mayus(e.target.value) })}
                className="h-11"
              />
            </Campo>
            <Campo etiqueta="NIT">
              <Input
                value={borrador.encabezado.nit}
                maxLength={48}
                onChange={(e) => cambiarEncabezado({ nit: mayus(e.target.value) })}
                className="h-11"
              />
            </Campo>
            <Campo etiqueta="Dirección">
              <Input
                value={borrador.encabezado.direccion}
                maxLength={96}
                onChange={(e) => cambiarEncabezado({ direccion: mayus(e.target.value) })}
                className="h-11"
              />
            </Campo>
            <Campo etiqueta="Teléfono">
              <Input
                value={borrador.encabezado.telefono}
                maxLength={48}
                onChange={(e) => cambiarEncabezado({ telefono: mayus(e.target.value) })}
                className="h-11"
              />
            </Campo>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Campo etiqueta="Horario (una línea por renglón)">
              <textarea
                value={borrador.encabezado.horario}
                maxLength={200}
                rows={3}
                placeholder={"LUNES A VIERNES 6 AM A 8 PM\nSÁBADOS 7 AM A 2 PM"}
                onChange={(e) => cambiarEncabezado({ horario: mayus(e.target.value) })}
                className={CLASE_TEXTAREA}
              />
            </Campo>
            <Campo etiqueta="Resolución de numeración DIAN (opcional)">
              <textarea
                value={borrador.encabezado.resolucionDian}
                maxLength={300}
                rows={3}
                placeholder="Resolución No. ... del ... Prefijo SP del 1 al 50000"
                onChange={(e) => cambiarEncabezado({ resolucionDian: mayus(e.target.value) })}
                className={CLASE_TEXTAREA}
              />
            </Campo>
          </div>
          <p className="-mt-3 text-xs text-text-muted">Los campos del encabezado que dejes vacíos no se imprimen.</p>

          <Campo etiqueta="Cajero que aparece en el recibo">
            <Select value={cajero?.usuarioId ?? AUTOMATICO} onValueChange={elegirCajero}>
              <SelectTrigger className="h-11 md:max-w-md">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={AUTOMATICO}>Quien realiza la operación (automático)</SelectItem>
                {listaEmpleados.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-text-muted">
              {empleados.isError
                ? "No se pudo cargar la lista de empleados."
                : listaEmpleados.length === 0 && !empleados.isLoading
                  ? "Aún no hay cuentas de empleado creadas."
                  : "Este nombre reemplaza al cajero en todos los recibos que se impriman o reimpriman."}
            </p>
          </Campo>

          <Campo etiqueta="Mensaje de pie (se centra y salta de línea por palabras)">
            <textarea
              value={borrador.piePagina}
              maxLength={300}
              rows={3}
              onChange={(e) => cambiar({ piePagina: mayus(e.target.value) })}
              className={CLASE_TEXTAREA}
            />
          </Campo>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {modificado && (
              <span className="text-xs text-text-muted">Guarda los cambios para poder imprimir pruebas.</span>
            )}
            <Button
              variant="outline"
              disabled={ocupado || modificado}
              onClick={() => probar(imprimirPrueba, mensajeOk("Prueba"))}
              className="gap-2"
            >
              {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Printer className="size-4" />}
              Imprimir prueba
            </Button>
            <Button
              disabled={ocupado || !modificado}
              onClick={guardar}
              className="bg-brand hover:bg-brand-hover text-white font-semibold gap-2 shadow-sm"
            >
              {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              Guardar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
