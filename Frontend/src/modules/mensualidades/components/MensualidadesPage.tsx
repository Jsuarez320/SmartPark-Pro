import { useState } from "react";
import { CreditCard, Loader2, Search } from "lucide-react";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { EncabezadoPagina } from "@/shared/components/panel/EncabezadoPagina";
import { EstadoVacio } from "@/shared/components/panel/EstadoVacio";
import { TarjetaDato } from "@/shared/components/panel/TarjetaDato";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { formatDiaLargo, getApiError } from "@/shared/utils/formatters";
import { useGestionMensualidades } from "../hooks/useGestionMensualidades";
import { useHorariosJornada, useMensualidades, useResumenMensualidades } from "../hooks/useMensualidades";
import {
  NOMBRE_JORNADA,
  NOMBRE_PERIODO,
  horaLegible,
  type EstadoMensualidad,
  type HorariosJornada,
  type Jornada,
} from "../mensualidades.types";
import { ControlAcceso } from "./ControlAcceso";
import { AvisoCobro, DialogosMensualidad } from "./DialogosMensualidad";
import { EstadoBadge } from "./EstadoBadge";

type Filtro = "todas" | EstadoMensualidad;

const COLUMNAS = ["Cliente", "Placas", "Plan / Jornada", "Vigencia", "Estado"];

function horarioDe(jornada: Jornada, h: HorariosJornada | undefined): string {
  if (jornada === "completa") return "Sin restricción de horario";
  if (!h) return "";
  const [ini, fin] = jornada === "manana" ? [h.jornadaMananaInicio, h.jornadaMananaFin] : [h.jornadaTardeInicio, h.jornadaTardeFin];
  return `${horaLegible(ini)} – ${horaLegible(fin)}`;
}

function textoVigencia(dias: number): string {
  if (dias === 0) return "Vence hoy";
  if (dias > 0) return `${dias} ${dias === 1 ? "día restante" : "días restantes"}`;
  return `Vencida hace ${-dias} ${dias === -1 ? "día" : "días"}`;
}

/** Mensualidades: control de acceso, contadores, listado, registro y renovación. */
export function MensualidadesPage() {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busqueda, setBusqueda] = useState("");
  const q = useDebounce(busqueda.trim(), 300);
  const gestion = useGestionMensualidades();

  // El control de acceso busca en todas; la tabla respeta el filtro.
  const todas = useMensualidades(undefined, "");
  const lista = useMensualidades(filtro === "todas" ? undefined : filtro, q);
  const resumen = useResumenMensualidades();
  const horarios = useHorariosJornada();
  const items = lista.data ?? [];
  const r = resumen.data;
  const error = lista.error ?? todas.error;
  const hayFiltros = Boolean(q) || filtro !== "todas";

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Mensualidades"
        subtitulo="Clientes con pago periódico, renovaciones y control de vencimientos."
        accion={
          <Button onClick={gestion.abrirNueva} className="rounded-lg bg-brand font-semibold text-white hover:bg-brand-hover">
            Registrar mensualidad
          </Button>
        }
      />

      <AvisoCobro gestion={gestion} />
      <ControlAcceso items={todas.data ?? []} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <TarjetaDato etiqueta="Total" valor={r ? r.vigentes + r.porVencer + r.pendientesPago + r.vencidas : "—"} />
        <TarjetaDato etiqueta="Activas" valor={r?.vigentes ?? "—"} claseValor="text-green-700" />
        <TarjetaDato etiqueta="Por vencer" valor={r?.porVencer ?? "—"} claseValor="text-amber-700" />
        <TarjetaDato etiqueta="Pendientes de pago" valor={r?.pendientesPago ?? "—"} claseValor="text-orange-700" />
        <TarjetaDato etiqueta="Vencidas" valor={r?.vencidas ?? "—"} claseValor="text-red-700" />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-subtle" />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por cliente, placa o tarjeta"
            aria-label="Buscar mensualidades"
            className="h-10 rounded-lg bg-surface pl-9"
          />
        </div>
        <select
          value={filtro}
          onChange={(e) => setFiltro(e.target.value as Filtro)}
          aria-label="Estado de la mensualidad"
          className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm sm:w-48"
        >
          <option value="todas">Todos los estados</option>
          <option value="vigente">Activas</option>
          <option value="por_vencer">Por vencer</option>
          <option value="pendiente_pago">Pendientes de pago</option>
          <option value="vencida">Vencidas</option>
          <option value="programada">Programadas</option>
        </select>
      </div>

      <ErrorBanner mensaje={error ? getApiError(error, "No se pudieron cargar las mensualidades") : null} />

      {lista.isLoading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-text-muted">
          <Loader2 className="size-4 animate-spin" /> Cargando...
        </div>
      ) : !lista.data ? null : items.length === 0 ? (
        <EstadoVacio
          icono={CreditCard}
          titulo={hayFiltros ? "Sin coincidencias" : "Sin mensualidades"}
          texto={hayFiltros ? "Ninguna mensualidad coincide con el filtro." : "Las mensualidades registradas aparecerán aquí."}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-background text-left text-xs uppercase tracking-wide text-text-muted">
                {COLUMNAS.map((c) => (
                  <th key={c} className="px-4 py-3 font-medium">
                    {c}
                  </th>
                ))}
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.id} className="border-b border-border-light last:border-0">
                  <td className="px-4 py-3">
                    <button onClick={() => gestion.verDetalle(m.id)} className="font-semibold text-text-primary hover:text-brand" title="Ver detalle">
                      {m.cliente}
                    </button>
                    <p className="text-xs text-text-muted">
                      {[m.celular, m.tarjeta && `Tarjeta ${m.tarjeta}`].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mono text-text-primary">{m.placa}</p>
                    {m.placaAlterna && <p className="font-mono text-xs text-text-muted">Alt. {m.placaAlterna}</p>}
                    <p className="text-xs capitalize text-text-muted">{m.tipoVehiculo}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-text-secondary">{NOMBRE_PERIODO[m.periodo]}</p>
                    <p className="text-xs text-text-muted">Jornada {NOMBRE_JORNADA[m.jornada].toLowerCase()}</p>
                    <p className="text-xs text-text-subtle">{horarioDe(m.jornada, horarios.data)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-text-secondary">Hasta {formatDiaLargo(m.fechaFin)}</p>
                    <p className="text-xs text-text-muted">{textoVigencia(m.diasRestantes)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <EstadoBadge estado={m.estado} sinGracia={m.pendientePago} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => gestion.editar(m)}
                        aria-label={`Editar ${m.placa}`}
                        className="h-9 rounded-lg px-3 text-sm font-semibold text-text-muted hover:bg-background hover:text-text-primary"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => gestion.renovar(m)}
                        aria-label={`Renovar ${m.placa}`}
                        className="h-9 rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-text-primary hover:bg-background"
                      >
                        Renovar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <DialogosMensualidad gestion={gestion} />
    </div>
  );
}
