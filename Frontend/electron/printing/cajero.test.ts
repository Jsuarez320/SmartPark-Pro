import assert from "node:assert/strict";
import test from "node:test";
import { CONFIG_POR_DEFECTO, validarConfig } from "./printerConfig.js";
import { ejemploPago } from "./ejemplos.js";
import { ticketHtml } from "./ticketHtml.js";

test("la config sin cajero es válida y queda en automático", () => {
  const { cajero: _omitido, ...sinCajero } = CONFIG_POR_DEFECTO;
  assert.equal(validarConfig(sinCajero).cajero, null);
});

test("valida el cajero elegido", () => {
  const c = validarConfig({ ...CONFIG_POR_DEFECTO, cajero: { usuarioId: "u1", nombre: "  Laura Gómez " } });
  assert.deepEqual(c.cajero, { usuarioId: "u1", nombre: "Laura Gómez" });
  assert.throws(() => validarConfig({ ...CONFIG_POR_DEFECTO, cajero: { usuarioId: "", nombre: "X" } }));
  assert.throws(() => validarConfig({ ...CONFIG_POR_DEFECTO, cajero: "Laura" }));
});

test("el recibo usa el cajero elegido y, sin él, el de la operación", () => {
  const recibo = ejemploPago();
  assert.match(ticketHtml(recibo, CONFIG_POR_DEFECTO), /ANA PÉREZ/);
  const html = ticketHtml(recibo, { ...CONFIG_POR_DEFECTO, cajero: { usuarioId: "u1", nombre: "Laura <Gómez>" } });
  assert.match(html, /Laura &lt;Gómez&gt;/);
  assert.doesNotMatch(html, /ANA PÉREZ/);
});
