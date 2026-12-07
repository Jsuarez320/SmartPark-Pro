// Primer uso y gestión de usuarios contra el backend empaquetado y una base nueva.
// Con SMARTPARK_TEST_API_URL apunta a un backend ya levantado (p. ej. desde el código fuente);
// su base debe estar vacía de usuarios.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Services, startServices } from "./services.js";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../Backend");
const pgsql = path.join(backendRoot, "build/pg-extract/pgsql");
const backend = path.join(backendRoot, "dist/smartpark-backend");
const externalApi = process.env.SMARTPARK_TEST_API_URL;
const missing = !externalApi && (!existsSync(path.join(pgsql, "bin/pg_ctl.exe")) || !existsSync(path.join(backend, "smartpark-backend.exe")));

const ADMIN = { nombre: "Ana", apellido: "Muñoz", username: "Ana.Admin", password: "clave-segura-1" };
const EMPLEADO = { nombre: "Luis", apellido: "Pérez", username: "luis", password: "clave-segura-2" };

describe("usuarios", { skip: missing && "faltan los binarios compilados" }, () => {
  let data: string;
  let services: Services;
  let adminToken: string;
  let adminId: string;
  let empleadoId: string;
  let empleadoSesion: { access_token: string; refresh_token: string };

  before(async () => {
    if (externalApi) return;
    data = await fs.mkdtemp(path.join(os.tmpdir(), "SmartPark servicios usuarios "));
    services = await startServices({ pgsql, backend, data });
  });
  after(async () => {
    await services?.stop();
    if (data) await fs.rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  });
  const apiUrl = () => externalApi ?? services.apiUrl;

  const call = async (method: string, route: string, body?: unknown, token?: string) => {
    const response = await fetch(`${apiUrl()}${route}`, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : undefined };
  };
  const login = async (username: string, password: string) => {
    const response = await fetch(`${apiUrl()}/auth/login`, {
      method: "POST",
      body: new URLSearchParams({ username, password }),
    });
    return { status: response.status, body: await response.json() };
  };

  it("una base nueva pide administrador y valida sus datos", async () => {
    assert.deepEqual((await call("GET", "/setup")).body, { requiereAdministrador: true });
    for (const malo of [{ password: "corta" }, { password: "x".repeat(73) }, { username: "con espacio" }, { nombre: "  " }]) {
      assert.equal((await call("POST", "/setup/administrador", { ...ADMIN, ...malo })).status, 422, JSON.stringify(malo));
    }
    assert.equal((await call("GET", "/usuarios")).status, 401);
  });

  it("el primer administrador se crea una sola vez", async () => {
    const [primero, segundo] = await Promise.all([
      call("POST", "/setup/administrador", ADMIN),
      call("POST", "/setup/administrador", { ...ADMIN, username: "intruso" }),
    ]);
    assert.deepEqual([primero.status, segundo.status].sort(), [201, 409]);
    assert.deepEqual((await call("GET", "/setup")).body, { requiereAdministrador: false });

    const creado = (primero.status === 201 ? primero : segundo).body;
    assert.equal(creado.esAdmin, true);
    assert.equal("passwordHash" in creado, false);
    adminId = creado.id;
    const sesion = await login(creado.username.toUpperCase(), ADMIN.password); // sin importar mayúsculas
    assert.equal(sesion.status, 200);
    adminToken = sesion.body.access_token;
  });

  it("el administrador crea empleados y no se repiten nombres de usuario", async () => {
    const creado = await call("POST", "/usuarios", EMPLEADO, adminToken);
    assert.equal(creado.status, 201);
    assert.equal(creado.body.esAdmin, false);
    empleadoId = creado.body.id;

    assert.equal((await call("POST", "/usuarios", { ...EMPLEADO, username: "LUIS" }, adminToken)).status, 409);
    // Dos usuarios sin correo conviven (migración de email opcional).
    assert.equal((await call("GET", "/usuarios", undefined, adminToken)).body.length, 2);
  });

  it("un empleado no puede gestionar usuarios", async () => {
    const sesion = await login(EMPLEADO.username, EMPLEADO.password);
    assert.equal(sesion.status, 200);
    empleadoSesion = sesion.body;
    const token = empleadoSesion.access_token;
    assert.equal((await call("GET", "/usuarios", undefined, token)).status, 403);
    assert.equal((await call("POST", "/usuarios", { ...EMPLEADO, username: "otro", esAdmin: true }, token)).status, 403);
    assert.equal((await call("PUT", `/usuarios/${adminId}/password`, { password: "robada-123" }, token)).status, 403);
  });

  it("desactivar corta el acceso de inmediato", async () => {
    const respuesta = await call("PUT", `/usuarios/${empleadoId}/estado`, { activo: false }, adminToken);
    assert.equal(respuesta.body.activo, false);

    assert.equal((await call("GET", "/tarifas/vigentes", undefined, empleadoSesion.access_token)).status, 401);
    assert.equal((await call("POST", "/auth/refresh", { refresh_token: empleadoSesion.refresh_token })).status, 401);
    assert.equal((await login(EMPLEADO.username, EMPLEADO.password)).status, 401);

    await call("PUT", `/usuarios/${empleadoId}/estado`, { activo: true }, adminToken);
    const sesion = await login(EMPLEADO.username, EMPLEADO.password);
    assert.equal(sesion.status, 200);
    empleadoSesion = sesion.body;
  });

  it("nadie se desactiva a sí mismo", async () => {
    const respuesta = await call("PUT", `/usuarios/${adminId}/estado`, { activo: false }, adminToken);
    assert.equal(respuesta.status, 409);
  });

  it("cambiar la contraseña invalida la anterior y las sesiones abiertas", async () => {
    const respuesta = await call("PUT", `/usuarios/${empleadoId}/password`, { password: "nueva-clave-3" }, adminToken);
    assert.equal(respuesta.status, 204);

    assert.equal((await call("POST", "/auth/refresh", { refresh_token: empleadoSesion.refresh_token })).status, 401);
    assert.equal((await login(EMPLEADO.username, EMPLEADO.password)).status, 401);
    assert.equal((await login(EMPLEADO.username, "nueva-clave-3")).status, 200);
  });
});
