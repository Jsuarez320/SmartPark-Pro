// Primer uso y acceso de la cuenta única contra el backend empaquetado y una base nueva.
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

describe("usuarios", { skip: missing && "faltan los binarios compilados" }, () => {
  let data: string;
  let services: Services;
  let adminToken: string;
  let adminId: string;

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

  it("ya no existe la gestión de usuarios: solo queda la cuenta del primer uso", async () => {
    for (const [metodo, ruta] of [["GET", "/usuarios"], ["POST", "/usuarios"], ["PUT", `/usuarios/${adminId}/estado`]] as const) {
      assert.equal((await call(metodo, ruta, metodo === "GET" ? undefined : {}, adminToken)).status, 404, `${metodo} ${ruta}`);
    }
  });

  it("una contraseña incorrecta no inicia sesión", async () => {
    assert.equal((await login(ADMIN.username, "otra-clave-9")).status, 401);
  });
});
