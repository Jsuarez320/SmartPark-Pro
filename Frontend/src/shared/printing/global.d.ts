/**
 * Declaración de lo que el preload expone en `window.smartpark`.
 * Es un archivo "script" (sin imports/exports de nivel superior) para que `Window`
 * se amplíe globalmente; por eso los tipos se referencian con import("...").
 *
 * `smartpark` y `printer` son opcionales: en el navegador (sin Electron) no existen.
 */
interface Window {
  smartpark?: {
    platform: string;
    /** Backend propio de la app instalada; en desarrollo no viene. */
    apiUrl?: string;
    printer?: {
      /** Imprime un recibo GUARDADO (ingreso, pago, mensualidad o cierre de caja). No recalcula nada. */
      imprimirRecibo(recibo: import("../types/recibo").ReciboApi): Promise<import("./types").ResultadoImpresion>;
      /** Líneas del ticket tal como se imprimirían, sin imprimir nada. */
      previsualizarRecibo(recibo: import("../types/recibo").ReciboApi): Promise<import("./types").ResultadoPrevisualizacion>;
      imprimirPrueba(): Promise<import("./types").ResultadoImpresion>;
      listarImpresoras(): Promise<import("./types").ResultadoImpresoras>;
      getConfig(): Promise<import("./types").ResultadoConfig>;
      setConfig(config: import("./types").PrinterConfig): Promise<import("./types").ResultadoConfig>;
    };
  };
}
