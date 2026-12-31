import { ANCHO_PUNTOS } from "./ticketHtml.js";

/** Imagen en blanco y negro lista para la impresora: 1 byte por punto (1 = negro). */
export interface Monocromo {
  ancho: number;
  alto: number;
  puntos: Uint8Array;
}

const UMBRAL = 165;
/** Filas por comando GS v 0: bandas cortas para no desbordar el búfer de la impresora. */
const FILAS_POR_BANDA = 128;

/**
 * BGRA (lo que entrega Electron) -> blanco y negro por umbral. El alfa se compone sobre blanco.
 * `bgra.length` debe ser ancho * alto * 4.
 */
export function aMonocromo(bgra: Uint8Array, ancho: number, alto: number): Monocromo {
  if (bgra.length !== ancho * alto * 4) throw new Error("La imagen del tiquete tiene un tamaño inesperado.");
  const puntos = new Uint8Array(ancho * alto);
  for (let i = 0; i < puntos.length; i++) {
    const a = bgra[i * 4 + 3]! / 255;
    const b = bgra[i * 4]! * a + 255 * (1 - a);
    const g = bgra[i * 4 + 1]! * a + 255 * (1 - a);
    const r = bgra[i * 4 + 2]! * a + 255 * (1 - a);
    puntos[i] = 0.299 * r + 0.587 * g + 0.114 * b < UMBRAL ? 1 : 0;
  }
  return { ancho, alto, puntos };
}

/** Monocromo -> BGRA (para mostrar en pantalla exactamente lo que se imprime). */
export function monocromoABgra(m: Monocromo): Buffer {
  const out = Buffer.alloc(m.ancho * m.alto * 4, 255);
  for (let i = 0; i < m.puntos.length; i++) {
    if (m.puntos[i]) out.fill(0, i * 4, i * 4 + 3);
  }
  return out;
}

/**
 * Bytes ESC/POS: reinicio, imagen en bandas (GS v 0, 8 puntos por byte, bit alto = punto de la
 * izquierda), avance, corte parcial y, si se pide, pulso al cajón.
 * El ancho debe ser múltiplo de 8 (576 = 72 bytes por fila).
 */
export function construirRaster(m: Monocromo, abrirCajon: boolean): Buffer {
  if (m.ancho % 8 !== 0) throw new Error("El ancho del tiquete debe ser múltiplo de 8 puntos.");
  if (m.ancho > ANCHO_PUNTOS) throw new Error("El tiquete es más ancho que el papel.");
  const bytesFila = m.ancho / 8;
  const partes: Buffer[] = [Buffer.from([0x1b, 0x40, 0x1b, 0x61, 0x00])]; // ESC @, ESC a 0

  for (let y0 = 0; y0 < m.alto; y0 += FILAS_POR_BANDA) {
    const filas = Math.min(FILAS_POR_BANDA, m.alto - y0);
    const banda = Buffer.alloc(8 + filas * bytesFila);
    banda.set([0x1d, 0x76, 0x30, 0x00, bytesFila & 0xff, bytesFila >> 8, filas & 0xff, filas >> 8]);
    for (let y = 0; y < filas; y++) {
      for (let x = 0; x < m.ancho; x++) {
        if (m.puntos[(y0 + y) * m.ancho + x]) banda[8 + y * bytesFila + (x >> 3)]! |= 0x80 >> (x & 7);
      }
    }
    partes.push(banda);
  }

  partes.push(Buffer.from([0x1b, 0x4a, 0x70])); // ESC J 112: avanza el papel hasta la cuchilla
  partes.push(Buffer.from([0x1d, 0x56, 0x42, 0x00])); // GS V 66 0: corte parcial
  if (abrirCajon) partes.push(Buffer.from([0x1b, 0x70, 0x00, 0x32, 0xfa])); // ESC p 0 50 250
  return Buffer.concat(partes);
}
