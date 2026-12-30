// Arranque y apagado de PostgreSQL y del backend empaquetados.
// No importa "electron": así se puede probar con `node --test`.
import { type ChildProcess, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync } from "node:fs";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";

const HOST = "127.0.0.1";
const DB_NAME = "smartpark";
const DB_USER = "smartpark";
const API_TIMEOUT_MS = 60_000;
const MAX_PG_LOG_BYTES = 5_000_000;

export interface RuntimePaths {
  /** Carpeta con bin/, lib/ y share/ de PostgreSQL. */
  pgsql: string;
  /** Carpeta con smartpark-backend.exe. */
  backend: string;
  /** Carpeta de datos del usuario: aquí vive todo lo que no se puede perder. */
  data: string;
}

export interface ServiceHooks {
  onStatus?: (message: string) => void;
  /** El backend se cerró sin que se lo pidieran. */
  onBackendExit?: (code: number | null) => void;
}

export interface Services {
  apiUrl: string;
  pgPort: number;
  backendPid: number;
  stop(): Promise<void>;
}

interface Secrets {
  dbPassword: string;
  secretKey: string;
}

export async function startServices(paths: RuntimePaths, hooks: ServiceHooks = {}): Promise<Services> {
  const logs = path.join(paths.data, "logs");
  const pgData = path.join(paths.data, "pgdata");
  const pgLog = path.join(logs, "postgres.log");
  await fs.mkdir(logs, { recursive: true });

  const startupLog = path.join(logs, "arranque.log");
  const log = (message: string) => appendFileSync(startupLog, `${new Date().toISOString()} ${message}\n`);
  const status = (message: string) => {
    log(message);
    hooks.onStatus?.(message);
  };

  const pg = (tool: string) => path.join(paths.pgsql, "bin", `${tool}.exe`);
  const backendExe = path.join(paths.backend, "smartpark-backend.exe");
  for (const exe of [pg("pg_ctl"), backendExe]) {
    if (!existsSync(exe)) throw new Error(`La instalación está incompleta: falta ${exe}`);
  }

  const secrets = await loadSecrets(paths.data, pgData);
  const baseEnv = cleanEnv();
  const pgEnv = { ...baseEnv, PGPASSWORD: secrets.dbPassword };

  const stopPostgres = async () => {
    // Código 0 de `status`: hay un servidor usando esta carpeta de datos.
    if ((await run(pg("pg_ctl"), ["status", "-D", pgData], { env: baseEnv })).code !== 0) return;
    const fast = await run(pg("pg_ctl"), ["stop", "-D", pgData, "-m", "fast", "-w", "-t", "30"], { env: baseEnv });
    if (fast.code !== 0) {
      await check(pg("pg_ctl"), ["stop", "-D", pgData, "-m", "immediate", "-w"], { env: baseEnv });
    }
  };

  if (!existsSync(path.join(pgData, "PG_VERSION"))) {
    status("Preparando la base de datos por primera vez…");
    await initCluster(pg("initdb"), paths.data, pgData, secrets.dbPassword, baseEnv);
  }

  status("Iniciando la base de datos…");
  await stopPostgres(); // quedó viva de un cierre forzado
  await rotate(pgLog, MAX_PG_LOG_BYTES);
  const pgPort = await freePort();
  // Sin capturar la salida: postgres heredaría la tubería y pg_ctl no "terminaría" nunca.
  await check(pg("pg_ctl"), ["start", "-D", pgData, "-l", pgLog, "-w", "-t", "60", "-o", `-p ${pgPort} -h ${HOST}`], {
    env: baseEnv,
    capture: false,
  });

  let backend: ChildProcess | undefined;
  let stopping = false;
  const stopBackend = async () => {
    if (!backend || backend.exitCode !== null || backend.signalCode !== null) return;
    const exited = new Promise<void>((resolve) => backend!.once("exit", () => resolve()));
    backend.stdin?.end(); // ver --stop-on-stdin-close en Backend/server.py
    const timer = setTimeout(() => backend!.kill(), 10_000);
    await exited;
    clearTimeout(timer);
  };

  try {
    const connection = ["-h", HOST, "-p", String(pgPort), "-U", DB_USER];
    const found = await check(
      pg("psql"),
      [...connection, "-d", "postgres", "-tAc", `SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}'`],
      { env: pgEnv },
    );
    if (found.trim() !== "1") await check(pg("createdb"), [...connection, DB_NAME], { env: pgEnv });

    const backendEnv = {
      ...baseEnv,
      DATABASE_HOST: HOST,
      DATABASE_PORT: String(pgPort),
      DATABASE_NAME: DB_NAME,
      DATABASE_USER: DB_USER,
      DATABASE_PASSWORD: secrets.dbPassword,
      SECRET_KEY: secrets.secretKey,
      LOG_DIR: logs,
    };

    status("Actualizando la base de datos…");
    await check(backendExe, ["migrate"], { env: backendEnv, cwd: paths.data });

    status("Iniciando el servicio…");
    const apiPort = await freePort();
    const apiUrl = `http://${HOST}:${apiPort}`;
    let stderrTail = "";
    backend = spawn(backendExe, ["serve", "--port", String(apiPort), "--stop-on-stdin-close"], {
      env: backendEnv,
      cwd: paths.data,
      stdio: ["pipe", "ignore", "pipe"],
      windowsHide: true,
    });
    backend.stderr!.on("data", (chunk) => (stderrTail = (stderrTail + chunk).slice(-4000)));
    backend.stdin!.on("error", () => undefined);
    let spawnError: Error | undefined;
    backend.on("error", (error) => (spawnError = error));
    await waitForApi(apiUrl, backend, () => spawnError?.message ?? stderrTail);

    backend.once("exit", (code) => {
      if (stopping) return;
      log(`El servicio se cerró solo (código ${code}).\n${stderrTail}`);
      hooks.onBackendExit?.(code);
    });
    status("Listo");

    return {
      apiUrl,
      pgPort,
      backendPid: backend.pid!,
      async stop() {
        if (stopping) return;
        stopping = true;
        await stopBackend();
        await stopPostgres();
        log("Servicios detenidos");
      },
    };
  } catch (error) {
    stopping = true;
    log(`Fallo en el arranque: ${error instanceof Error ? error.message : error}`);
    await stopBackend();
    await stopPostgres();
    throw error;
  }
}

/** Claves propias de este equipo. Se crean una sola vez, junto con la base de datos. */
async function loadSecrets(data: string, pgData: string): Promise<Secrets> {
  const file = path.join(data, "config.json");
  if (existsSync(file)) {
    const secrets = JSON.parse(await fs.readFile(file, "utf8")) as Partial<Secrets>;
    if (secrets.dbPassword && secrets.secretKey) return secrets as Secrets;
    throw new Error(`El archivo de configuración está dañado: ${file}`);
  }
  // Con otra contraseña no se podría abrir la base existente: mejor detenerse.
  if (existsSync(path.join(pgData, "PG_VERSION"))) {
    throw new Error(`Hay una base de datos pero falta su configuración: ${file}`);
  }
  const secrets: Secrets = {
    dbPassword: randomBytes(32).toString("hex"),
    secretKey: randomBytes(32).toString("hex"),
  };
  const temporary = `${file}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(secrets, null, 2), { flush: true });
  await fs.rename(temporary, file);
  return secrets;
}

/** initdb en una carpeta aparte: si se corta a medias, nunca queda un pgdata incompleto. */
async function initCluster(
  initdb: string,
  data: string,
  pgData: string,
  password: string,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  if (existsSync(pgData) && (await fs.readdir(pgData)).length > 0) {
    throw new Error(`La carpeta de la base de datos tiene archivos que no se reconocen: ${pgData}`);
  }
  const staging = path.join(data, "pgdata-nueva");
  const passwordFile = path.join(data, "initdb.pw");
  await fs.rm(staging, { recursive: true, force: true });
  await fs.writeFile(passwordFile, password);
  try {
    await check(
      initdb,
      ["-D", staging, "-U", DB_USER, `--pwfile=${passwordFile}`, "-A", "scram-sha-256", "-E", "UTF8",
        "--locale-provider=builtin", "--builtin-locale=C.UTF-8", "--locale=C"],
      { env },
    );
  } finally {
    await fs.rm(passwordFile, { force: true });
  }
  await fs.rm(pgData, { recursive: true, force: true }); // vacía o inexistente
  // El antivirus puede retener archivos recién creados por un instante.
  for (let attempt = 1; ; attempt++) {
    try {
      return await fs.rename(staging, pgData);
    } catch (error) {
      if (attempt === 10) throw error;
      await delay(500);
    }
  }
}

/** El entorno del usuario no debe cambiar a qué base ni con qué opciones nos conectamos. */
function cleanEnv(): NodeJS.ProcessEnv {
  const blocked = /^(PG|PYTHON|DATABASE_)|^(SECRET_KEY|ALGORITHM|DEBUG|CORS_ORIGINS|LOG_DIR|ACCESS_TOKEN_EXPIRE_MINUTES|REFRESH_TOKEN_EXPIRE_HOURS)$/i;
  return Object.fromEntries(Object.entries(process.env).filter(([name]) => !blocked.test(name)));
}

interface RunOptions {
  env: NodeJS.ProcessEnv;
  cwd?: string;
  capture?: boolean;
}

function run(exe: string, args: string[], { env, cwd, capture = true }: RunOptions) {
  return new Promise<{ code: number | null; output: string }>((resolve, reject) => {
    const child = spawn(exe, args, { env, cwd, windowsHide: true, stdio: capture ? ["ignore", "pipe", "pipe"] : "ignore" });
    let output = "";
    const collect = (chunk: Buffer) => (output = (output + chunk).slice(-8000));
    child.stdout?.on("data", collect);
    child.stderr?.on("data", collect);
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, output }));
  });
}

async function check(exe: string, args: string[], options: RunOptions): Promise<string> {
  const { code, output } = await run(exe, args, options);
  if (code !== 0) throw new Error(`${path.basename(exe)} terminó con código ${code}.\n${output}`);
  return output;
}

async function waitForApi(apiUrl: string, child: ChildProcess, detail: () => string): Promise<void> {
  const deadline = Date.now() + API_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`El servicio se cerró al iniciar.\n${detail()}`);
    }
    try {
      const response = await fetch(`${apiUrl}/`, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return;
    } catch {
      // todavía no escucha
    }
    await delay(300);
  }
  throw new Error(`El servicio no respondió en ${API_TIMEOUT_MS / 1000} s.\n${detail()}`);
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on("error", reject);
    server.listen(0, HOST, () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

async function rotate(file: string, maxBytes: number): Promise<void> {
  const size = await fs.stat(file).then((s) => s.size).catch(() => 0);
  if (size > maxBytes) await fs.rename(file, `${file}.1`);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
