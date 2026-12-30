// Pruebas de integración contra el PostgreSQL y el backend reales.
// Antes: Backend/fetch_postgres.ps1 y Backend/build_backend.ps1.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { type RuntimePaths, type Services, startServices } from "./services.js";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../Backend");
const pgsql = path.join(backendRoot, "build/pg-extract/pgsql");
const backend = path.join(backendRoot, "dist/smartpark-backend");
const missing = !existsSync(path.join(pgsql, "bin/pg_ctl.exe")) || !existsSync(path.join(backend, "smartpark-backend.exe"));

describe("servicios empaquetados", { skip: missing && "faltan los binarios compilados" }, () => {
  let paths: RuntimePaths;
  let services: Services | undefined;

  before(async () => {
    // Espacios, tildes y eñe: así puede llamarse la carpeta del usuario de Windows.
    const data = await fs.mkdtemp(path.join(os.tmpdir(), "SmartPark servicios Muñoz José "));
    paths = { pgsql, backend, data };
  });

  after(async () => {
    await services?.stop();
    await fs.rm(paths.data, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  });

  const sql = (query: string) => {
    const { dbPassword } = JSON.parse(readFileSync(path.join(paths.data, "config.json"), "utf8"));
    return execFileSync(
      path.join(pgsql, "bin/psql.exe"),
      ["-h", "127.0.0.1", "-p", String(services!.pgPort), "-U", "smartpark", "-d", "smartpark", "-tAc", query],
      { env: { ...process.env, PGPASSWORD: dbPassword }, encoding: "utf8" },
    ).trim();
  };

  const postgresRunning = () => {
    try {
      execFileSync(path.join(pgsql, "bin/pg_ctl.exe"), ["status", "-D", path.join(paths.data, "pgdata")], { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  };

  const assertApiUp = async () => assert.equal((await fetch(`${services!.apiUrl}/`)).status, 200);

  it("primer arranque, aun si uno anterior se cortó durante initdb", async () => {
    await fs.mkdir(path.join(paths.data, "pgdata-nueva"));
    await fs.writeFile(path.join(paths.data, "pgdata-nueva/basura"), "a medias");

    services = await startServices(paths);

    await assertApiUp();
    assert.equal(existsSync(path.join(paths.data, "initdb.pw")), false);
    sql("CREATE TABLE marca (valor text); INSERT INTO marca VALUES ('intacto')");
  });

  it("solo escucha en 127.0.0.1", async (t) => {
    const lan = Object.values(os.networkInterfaces()).flat().find((i) => i?.family === "IPv4" && !i.internal)?.address;
    if (!lan) return t.skip("sin interfaz de red");
    for (const port of [services!.pgPort, Number(new URL(services!.apiUrl).port)]) {
      const connected = await new Promise<boolean>((resolve) => {
        const socket = net.connect({ host: lan, port, timeout: 1500 });
        const done = (value: boolean) => (socket.destroy(), resolve(value));
        socket.on("connect", () => done(true)).on("error", () => done(false)).on("timeout", () => done(false));
      });
      assert.equal(connected, false, `el puerto ${port} responde desde la red`);
    }
  });

  it("el cierre es ordenado y no deja procesos", async () => {
    const { backendPid, apiUrl } = services!;
    await services!.stop();

    assert.equal(postgresRunning(), false);
    assert.throws(() => process.kill(backendPid, 0));
    await assert.rejects(fetch(`${apiUrl}/`));
    assert.match(readFileSync(path.join(paths.data, "logs/backend.log"), "utf8"), /Application shutdown complete/);
  });

  it("reiniciar conserva los datos", async () => {
    services = await startServices(paths);
    await assertApiUp();
    assert.equal(sql("SELECT valor FROM marca"), "intacto");
  });

  it("se recupera de un cierre forzado que dejó PostgreSQL vivo", async () => {
    let unexpected = false;
    await services!.stop();
    services = await startServices(paths, { onBackendExit: () => (unexpected = true) });
    process.kill(services.backendPid); // sin llamar stop(): como si todo se hubiera caído
    await new Promise((resolve) => setTimeout(resolve, 1500));
    assert.equal(unexpected, true, "no se avisó de la caída del servicio");
    assert.equal(postgresRunning(), true);

    services = await startServices(paths);

    await assertApiUp();
    assert.equal(sql("SELECT valor FROM marca"), "intacto");
  });

  it("arranca con un postmaster.pid viejo, como tras un corte de luz", async () => {
    await services!.stop();
    // El PID pertenece a un proceso vivo que no es PostgreSQL (Windows los reutiliza).
    await fs.writeFile(
      path.join(paths.data, "pgdata/postmaster.pid"),
      `${process.pid}\n${path.join(paths.data, "pgdata")}\n1700000000\n5432\n\n127.0.0.1\n  0         0\nready   \n`,
    );

    services = await startServices(paths);

    await assertApiUp();
    assert.equal(sql("SELECT valor FROM marca"), "intacto");
  });

  it("no toca la base si falta su configuración", async () => {
    await services!.stop();
    const config = path.join(paths.data, "config.json");
    await fs.rename(config, `${config}.aparte`);
    await assert.rejects(startServices(paths), /falta su configuración/);
    assert.equal(existsSync(path.join(paths.data, "pgdata/PG_VERSION")), true);
    await fs.rename(`${config}.aparte`, config);
  });

  it("si el arranque falla, no deja PostgreSQL encendido", async () => {
    const config = path.join(paths.data, "config.json");
    const original = readFileSync(config, "utf8");
    await fs.writeFile(config, JSON.stringify({ ...JSON.parse(original), dbPassword: "equivocada" }));
    await assert.rejects(startServices(paths), /psql\.exe/);
    assert.equal(postgresRunning(), false);
    await fs.writeFile(config, original);
  });
});
