import { useState } from "react";
import { EncabezadoPagina } from "@/shared/components/panel/EncabezadoPagina";
import { Pestanas } from "@/shared/components/Pestanas";
import { Button } from "@/shared/components/ui/button";
import { isAdminRole, useAuthStore } from "@/stores/authStore";
import { FestivosTab } from "./FestivosTab";
import { HistorialTab } from "./HistorialTab";
import { ParametrosTab } from "./ParametrosTab";
import { PreciosTab } from "./PreciosTab";
import { SimuladorTab } from "./SimuladorTab";

type Seccion = "precios" | "parametros" | "festivos" | "simulador" | "historial";

/**
 * Tarifas. Todos los usuarios editan los precios; parámetros de cobro, festivos, simulador e historial
 * son del administrador (el backend también lo exige).
 */
export function TarifasPage() {
  const esAdmin = useAuthStore((s) => isAdminRole(s.user?.role));
  const [seccion, setSeccion] = useState<Seccion>("precios");
  // Cambiar la clave vuelve a montar los precios: descarta lo que no se haya guardado.
  const [reinicio, setReinicio] = useState(0);

  return (
    <div className="space-y-5">
      <EncabezadoPagina
        titulo="Tarifas"
        subtitulo="Cobro por horas y precios de mensualidad por vehículo."
        accion={
          seccion === "precios" && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setReinicio((n) => n + 1)}
              title="Descarta los cambios sin guardar"
              className="rounded-lg border-border bg-surface font-semibold hover:bg-background"
            >
              Restaurar valores
            </Button>
          )
        }
      />

      {esAdmin && (
        <Pestanas
          etiquetaAccesible="Secciones de tarifas"
          valor={seccion}
          onChange={setSeccion}
          items={[
            { valor: "precios", etiqueta: "Precios" },
            { valor: "parametros", etiqueta: "Parámetros" },
            { valor: "festivos", etiqueta: "Festivos" },
            { valor: "simulador", etiqueta: "Simulador" },
            { valor: "historial", etiqueta: "Historial" },
          ]}
        />
      )}

      {seccion === "precios" && <PreciosTab key={reinicio} />}
      {seccion === "parametros" && <ParametrosTab />}
      {seccion === "festivos" && <FestivosTab />}
      {seccion === "simulador" && <SimuladorTab />}
      {seccion === "historial" && <HistorialTab />}
    </div>
  );
}
