import { BrowserWindow, nativeImage } from "electron";
import { aMonocromo, construirRaster, monocromoABgra, type Monocromo } from "./rasterEscPos.js";
import { ticketHtml, ANCHO_PUNTOS } from "./ticketHtml.js";
import type { PrinterConfig, ReciboGuardado } from "./types.js";

export interface TicketRenderizado {
  mono: Monocromo;
  /** PNG en data URL: exactamente los puntos que saldrÃ¡n en el papel. */
  vistaPrevia: string;
}

/**
 * Dibuja el HTML del tiquete en una ventana oculta de 576 px y lo convierte a blanco y negro.
 * Es la Ãºnica ruta: la vista previa y la impresiÃ³n usan este mismo resultado.
 */
export interface TicketRenderizado {
  mono: Monocromo;
  /** PNG en data URL: exactamente los puntos que saldrán en el papel. */
  vistaPrevia: string;
}

export async function renderizarTicket(recibo: ReciboGuardado, config: PrinterConfig, logo?: string): Promise<TicketRenderizado> {
  const ventana = new BrowserWindow({
    show: false,
    width: ANCHO_PUNTOS,
    height: 400,
    useContentSize: true,
    frame: false,
    webPreferences: { offscreen: true, backgroundThrottling: false, sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false },
  });
  try {
    const html = ticketHtml(recibo, config, logo);
    await ventana.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    // Espera a que el logo y las fuentes estÃ©n listos antes de medir.
    await ventana.webContents.executeJavaScript(
      `Promise.all([document.fonts.ready, ...Array.from(document.images, i => i.decode().catch(() => {}))]).then(() => document.documentElement.scrollHeight)`,
    );
    const alto = Math.ceil(await ventana.webContents.executeJavaScript("document.documentElement.scrollHeight"));
    ventana.setContentSize(ANCHO_PUNTOS, alto);
    await new Promise((r) => setTimeout(r, 120)); // un cuadro para que el fondo offscreen se pinte
    let imagen = await ventana.webContents.capturePage({ x: 0, y: 0, width: ANCHO_PUNTOS, height: alto });
    // En pantallas con escala > 100 % la captura sale mÃ¡s grande: se devuelve a 1 px = 1 punto.
    const tam = imagen.getSize();
    if (tam.width !== ANCHO_PUNTOS) imagen = imagen.resize({ width: ANCHO_PUNTOS, height: alto, quality: "best" });
    const { width, height } = imagen.getSize();
    const mono = aMonocromo(imagen.toBitmap(), width, height);
    const png = nativeImage.createFromBitmap(monocromoABgra(mono), { width, height }).toPNG();
    return { mono, vistaPrevia: `data:image/png;base64,${png.toString("base64")}` };
  } finally {
    ventana.destroy();
  }
}

/** Bytes ESC/POS de un recibo: imagen del tiquete + corte (+ cajÃ³n). */
export async function construirTicketImagen(recibo: ReciboGuardado, config: PrinterConfig, logo?: string): Promise<Buffer> {
  const { mono } = await renderizarTicket(recibo, config, logo);
  return construirRaster(mono, config.abrirCajon);
}


