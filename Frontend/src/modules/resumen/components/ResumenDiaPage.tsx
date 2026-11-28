import { Link } from "react-router-dom";
import { ArrowRight, Banknote, Clock, CreditCard, Receipt } from "lucide-react";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { EncabezadoPagina, TituloSeccion } from "@/shared/components/panel/EncabezadoPagina";
import { EstadoVacio } from "@/shared/components/panel/EstadoVacio";
import { TarjetaDato } from "@/shared/components/panel/TarjetaDato";
import { NOMBRE_TIPO_RECIBO, numeroRecibo } from "@/shared/types/recibo";
import { formatCurrencyCOP, formatFechaHora, getApiError } from "@/shared/utils/formatters";
import { useTurnoActual } from "@/modules/caja";
import { useResumenMensualidades } from "@/modules/mensualidades";
import { VehiculosActivos, usePatio } from "@/modules/operaciones";
import { useBuscarRecibos, useCobrosDeHoy } from "@/modules/recibos";
import { useAuthStore } from "@/stores/authStore";

const ACCIONES = [
  { to: "/horas", icono: Clock, titulo: "Registrar ingreso o salida", texto: "Control por placa con detección automática." },
  { to: "/mensualidades", icono: CreditCard, titulo: "Gestionar mensualidades", texto: "Clientes, renovaciones y vencimientos." },
  { to: "/caja", icono: Banknote, titulo: "Cierre de caja", texto: "Resumen del día y conciliación." },
];

/** Estado operativo del parqueadero: primera pantalla al entrar. Un «—» significa que el dato no ha llegado. */
export function ResumenDiaPage() {
  const nombre = useAuthStore((s) => s.user?.nombre ?? "");
  const patio = usePatio("");
  const cobros = useCobrosDeHoy();
  const turno = useTurnoActual();
  const mensualidades = useResumenMensualidades();
  const recibos = useBuscarRecibos({ limit: 4 });

  const error = patio.error ?? cobros.error ?? turno.error ?? mensualidades.error ?? recibos.error;
  const m = mensualidades.data;

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo={`Hola, ${nombre.split(" ")[0]}`} subtitulo="Este es el estado operativo del parqueadero en este momento." />

      <ErrorBanner mensaje={error ? getApiError(error, "No se pudo cargar el resumen") : null} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaDato etiqueta="Vehículos activos" icono={Clock} valor={patio.data?.length ?? "—"} detalle="Dentro del parqueadero" />
        <TarjetaDato
          etiqueta="Ingresos de hoy"
          icono={Receipt}
          valor={cobros.data ? formatCurrencyCOP(cobros.data.total) : "—"}
          detalle={cobros.data ? `${cobros.data.pagos} ${cobros.data.pagos === 1 ? "pago registrado" : "pagos registrados"}` : undefined}
        />
        <TarjetaDato
          etiqueta="Efectivo esperado"
          icono={Banknote}
          valor={turno.data === undefined ? "—" : formatCurrencyCOP(turno.data?.esperadoEfectivo ?? 0)}
          detalle={turno.data === undefined ? undefined : turno.data ? "Base más cobros en efectivo" : "Sin caja abierta"}
        />
        <TarjetaDato
          etiqueta="Mensualidades por vencer"
          icono={CreditCard}
          valor={m?.porVencer ?? "—"}
          detalle={m ? `${m.vigentes} activas · ${m.vencidas} vencidas` : undefined}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <section className="space-y-3">
            <TituloSeccion>Acciones rápidas</TituloSeccion>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {ACCIONES.map(({ to, icono: Icono, titulo, texto }) => (
                <Link key={to} to={to} className="group flex flex-col rounded-xl border border-border bg-surface p-4 transition-colors hover:border-brand">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-brand-light text-brand">
                    <Icono className="size-4" />
                  </div>
                  <p className="mt-4 text-sm font-semibold text-text-primary">{titulo}</p>
                  <p className="mt-1 flex-1 text-xs leading-5 text-text-muted">{texto}</p>
                  <span className="mt-3 flex items-center gap-1 text-xs font-semibold text-brand">
                    Abrir <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <VehiculosActivos vacio={{ titulo: "Sin vehículos dentro", texto: "Los ingresos por horas aparecerán en este panel." }} />
        </div>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <TituloSeccion>Recibos recientes</TituloSeccion>
            <Link to="/recibos" className="text-xs font-semibold text-brand hover:underline">
              Ver historial
            </Link>
          </div>
          {!recibos.data ? (
            <p className="py-12 text-center text-sm text-text-muted">{recibos.isLoading ? "Cargando..." : "—"}</p>
          ) : recibos.data.length === 0 ? (
            <EstadoVacio icono={Receipt} titulo="Aún no hay recibos" texto="Los recibos de ingreso, pago y cierre se guardarán aquí." />
          ) : (
            <ul className="divide-y divide-border-light overflow-hidden rounded-xl border border-border bg-surface">
              {recibos.data.map((r) => (
                <li key={r.id}>
                  <Link to={`/recibos?numero=${r.numero}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-background">
                    <div>
                      <p className="text-sm font-semibold text-text-primary">
                        {NOMBRE_TIPO_RECIBO[r.tipo]}
                        {r.placa && <span className="ml-2 font-mono tracking-wider">{r.placa}</span>}
                      </p>
                      <p className="text-xs text-text-muted">
                        No. {numeroRecibo(r.numero)} · {formatFechaHora(r.creadoEn)}
                      </p>
                    </div>
                    {r.total != null && <p className="text-sm font-semibold text-text-primary">{formatCurrencyCOP(r.total)}</p>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
