import { EncabezadoPagina } from "@/shared/components/panel/EncabezadoPagina";
import { ImpresoraSection } from "./ImpresoraSection";

/**
 * Configuración del equipo (solo administrador): la impresora térmica.
 * Las tarifas, los parámetros de cobro y los festivos están en Tarifas.
 */
export function ConfiguracionPage() {
  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Configuración" subtitulo="Impresora y datos que salen en los recibos." />
      <ImpresoraSection />
    </div>
  );
}
