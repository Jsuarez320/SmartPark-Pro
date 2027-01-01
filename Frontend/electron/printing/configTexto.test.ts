import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { CONFIG_POR_DEFECTO, guardarConfig, leerConfig, validarConfig } from "./printerConfig.js";

const escrito = {
  ...CONFIG_POR_DEFECTO,
  encabezado: {
    nombre: "Parqueadero Doce con Primera",
    titular: "Elkin Mendoza Pérez",
    nit: "1092529667-a",
    horario: "Lunes a viernes 7 am a 7 pm\nSábados 7 am a 2 pm",
    direccion: "Cl 12 # 1 - 62 La Playa",
    telefono: "320 436 8215",
    resolucionDian: "Resolución no. 123 del año 2026",
  },
  piePagina: "No se responde por cascos\nni objetos dejados en el vehículo",
};

test("todos los textos de la configuración se guardan en mayúsculas", () => {
  const c = validarConfig(escrito);
  assert.equal(c.encabezado.nombre, "PARQUEADERO DOCE CON PRIMERA");
  assert.equal(c.encabezado.titular, "ELKIN MENDOZA PÉREZ");
  assert.equal(c.encabezado.nit, "1092529667-A");
  assert.equal(c.encabezado.horario, "LUNES A VIERNES 7 AM A 7 PM\nSÁBADOS 7 AM A 2 PM");
  assert.equal(c.encabezado.direccion, "CL 12 # 1 - 62 LA PLAYA");
  assert.equal(c.encabezado.resolucionDian, "RESOLUCIÓN NO. 123 DEL AÑO 2026");
  assert.equal(c.piePagina, "NO SE RESPONDE POR CASCOS\nNI OBJETOS DEJADOS EN EL VEHÍCULO");
});

test("lo que se guarda en disco es lo mismo que se vuelve a leer, campo por campo", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "smartpark-cfg-"));
  try {
    const guardada = guardarConfig(dir, escrito);
    const leida = leerConfig(dir);
    assert.deepEqual(leida, guardada);
    assert.equal(leida.encabezado.telefono, "320 436 8215");
    assert.equal(leida.encabezado.titular, "ELKIN MENDOZA PÉREZ");
    assert.equal(leida.piePagina, guardada.piePagina);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
