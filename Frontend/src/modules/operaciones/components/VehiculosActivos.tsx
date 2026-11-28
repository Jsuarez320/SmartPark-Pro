import { useState } from "react";
import { Clock, Loader2, Search } from "lucide-react";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { TituloSeccion } from "@/shared/components/panel/EncabezadoPagina";
import { EstadoVacio } from "@/shared/components/panel/EstadoVacio";
import { Input } from "@/shared/components/ui/input";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { getApiError } from "@/shared/utils/formatters";
import { usePatio } from "../hooks/usePatio";
import type { ItemPatio } from "../operaciones.types";
import { TablaVehiculos } from "./TablaVehiculos";

interface VehiculosActivosProps {
  vacio: { titulo: string; texto: string };
  /** Con él aparecen el botón «Salida», el contador y el buscador. */
  onSalida?: (item: ItemPatio) => void;
  deshabilitado?: boolean;
}

/** Sección «Vehículos activos» (resumen del día y clientes por horas). */
export function VehiculosActivos({ vacio, onSalida, deshabilitado }: VehiculosActivosProps) {
  const [busqueda, setBusqueda] = useState("");
  const q = useDebounce(busqueda.trim(), 300);
  const { data, isLoading, error } = usePatio(q);
  const items = data ?? [];

  return (
    <section className="space-y-3" aria-label="Vehículos activos">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloSeccion>
          Vehículos activos{onSalida && data ? ` (${items.length})` : ""}
        </TituloSeccion>
        {onSalida && (busqueda || items.length > 0) && (
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-subtle" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar placa o tiquete"
              aria-label="Buscar en el parqueadero"
              className="h-9 bg-surface pl-9"
            />
          </div>
        )}
      </div>

      <ErrorBanner mensaje={error ? getApiError(error, "No se pudo cargar el parqueadero") : null} />

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-text-muted">
          <Loader2 className="size-4 animate-spin" /> Cargando...
        </div>
      ) : !data ? null : items.length === 0 ? (
        <EstadoVacio icono={Clock} titulo={q ? "Sin coincidencias" : vacio.titulo} texto={q ? "Ningún vehículo coincide con la búsqueda." : vacio.texto} />
      ) : (
        <div className="rounded-xl border border-border bg-surface p-3">
          <TablaVehiculos items={items} onSalida={onSalida} deshabilitado={deshabilitado} />
        </div>
      )}
    </section>
  );
}
