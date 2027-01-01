import { EncabezadoPagina } from "@/shared/components/panel/EncabezadoPagina";
import { EmpleadosSection } from "./EmpleadosSection";
import { ImpresoraSection } from "./ImpresoraSection";

/**
 * Configuración del equipo (solo administrador): la impresora térmica y las cuentas de empleado.
 * Las tarifas, los parámetros de cobro y los festivos están en Tarifas.
 */
export function ConfiguracionPage() {
  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Configuración" subtitulo="Impresora, datos de los recibos y empleados." />
      <ImpresoraSection />
      <EmpleadosSection />
    </div>
  );
}
