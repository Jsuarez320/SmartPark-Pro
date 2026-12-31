import assert from "node:assert/strict";
import test from "node:test";
import { aMonocromo, construirRaster } from "./rasterEscPos.js";

const bgra = (gris: number[]): Uint8Array => Uint8Array.from(gris.flatMap((g) => [g, g, g, 255]));

test("aMonocromo: oscuro = 1, claro = 0, y rechaza tamaños inconsistentes", () => {
  const m = aMonocromo(bgra([0, 255, 100, 200]), 4, 1);
  assert.deepEqual(Array.from(m.puntos), [1, 0, 1, 0]);
  assert.throws(() => aMonocromo(new Uint8Array(3), 4, 1));
});

test("aMonocromo: lo transparente cuenta como blanco", () => {
  const m = aMonocromo(Uint8Array.from([0, 0, 0, 0]), 1, 1);
  assert.equal(m.puntos[0], 0);
});

test("construirRaster: cabecera GS v 0, bit alto a la izquierda, bandas, corte y cajón", () => {
  const ancho = 16;
  const alto = 130; // 128 + 2 filas -> dos bandas
  const puntos = new Uint8Array(ancho * alto);
  puntos[0] = 1; // primer punto de la primera fila
  puntos[ancho - 1] = 1; // último punto de la primera fila
  const b = construirRaster({ ancho, alto, puntos }, true);

  assert.deepEqual(Array.from(b.subarray(0, 5)), [0x1b, 0x40, 0x1b, 0x61, 0x00]);
  const o = 5;
  assert.deepEqual(Array.from(b.subarray(o, o + 8)), [0x1d, 0x76, 0x30, 0x00, 2, 0, 128, 0]);
  assert.equal(b[o + 8], 0x80);
  assert.equal(b[o + 9], 0x01);
  const o2 = o + 8 + 128 * 2;
  assert.deepEqual(Array.from(b.subarray(o2, o2 + 8)), [0x1d, 0x76, 0x30, 0x00, 2, 0, 2, 0]);
  assert.deepEqual(Array.from(b.subarray(b.length - 5)), [0x1b, 0x70, 0x00, 0x32, 0xfa]);
  assert.throws(() => construirRaster({ ancho: 12, alto: 1, puntos: new Uint8Array(12) }, false));
});
