import { app, BrowserWindow, dialog, Menu, protocol, shell } from "electron";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { registerPrinterIpc } from "./printing/ipc.js";
import { APP_ORIGIN, APP_SCHEME, resolveAsset } from "./runtime/appProtocol.js";
import { type RuntimePaths, type Services, startServices } from "./runtime/services.js";
import { createSplash } from "./runtime/splash.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDev = !app.isPackaged;
// En desarrollo se usan Vite y un backend aparte. SMARTPARK_EMBEDDED=1 ensaya lo instalado:
// interfaz compilada, servicios propios y sin DevTools.
const useDevServer = isDev && process.env.SMARTPARK_EMBEDDED !== "1";

// El nombre visible cambió, pero las carpetas de datos conservan "SmartPark Pro" para no dejar
// huérfanas la base de datos ni la configuración de la impresora de instalaciones existentes.
app.setPath("userData", path.join(app.getPath("appData"), "SmartPark Pro"));

// Debe declararse antes de que la app esté lista.
protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

// El tiquete se dibuja en una ventana oculta: con render por software no depende de la GPU del equipo
// de caja (en algunos falla con "UnknownVizError"). La interfaz no necesita aceleración.
app.disableHardwareAcceleration();

let mainWindow: BrowserWindow | undefined;
let services: Promise<Services> | undefined;
let apiUrl: string | undefined;
let quitting = false;

/** Icono de la ventana: en desarrollo está en build/, empaquetado en resources/. */
const APP_ICON = app.isPackaged
  ? path.join(process.resourcesPath, "icon.ico")
  : path.join(__dirname, "../build/icon.ico");

function createWindow() {
  const window = new BrowserWindow({
    icon: APP_ICON,
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 680,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: useDevServer,
      // El puerto cambia en cada arranque: el preload lo recibe aquí.
      additionalArguments: apiUrl ? [`--smartpark-api=${apiUrl}`] : []
    }
  });
  mainWindow = window;
  window.on("closed", () => (mainWindow = undefined));

  if (useDevServer) {
    void window.loadURL("http://127.0.0.1:5173");
    window.webContents.openDevTools({ mode: "detach" });
    return;
  }

  void window.loadURL(`${APP_ORIGIN}/`);
}

function serveInterface() {
  const dist = path.join(__dirname, "../dist");
  protocol.handle(APP_SCHEME, async (request) => {
    const asset = await resolveAsset(dist, request.url);
    if (!asset) return new Response("No encontrado", { status: 404 });
    return new Response(new Uint8Array(await fs.readFile(asset.file)), { headers: { "Content-Type": asset.type } });
  });
}

function runtimePaths(): RuntimePaths {
  const backendSources = path.resolve(app.getAppPath(), "../Backend");
  const localAppData = process.env.LOCALAPPDATA ?? path.join(app.getPath("home"), "AppData", "Local");
  return {
    pgsql: isDev ? path.join(backendSources, "build/pg-extract/pgsql") : path.join(process.resourcesPath, "pgsql"),
    backend: isDev ? path.join(backendSources, "dist/smartpark-backend") : path.join(process.resourcesPath, "backend"),
    data: path.join(localAppData, "SmartPark Pro")
  };
}

/** Muestra el error y devuelve true si el usuario pide reintentar. */
async function askRetry(message: string, detail: string, retryLabel: string): Promise<boolean> {
  const logs = path.join(runtimePaths().data, "logs");
  for (;;) {
    const { response } = await dialog.showMessageBox({
      type: "error",
      title: "Parqueadero La Doce con Primera",
      message,
      detail: detail.slice(0, 600),
      buttons: [retryLabel, "Abrir registros", "Salir"],
      defaultId: 0,
      cancelId: 2,
      noLink: true
    });
    if (response !== 1) return response === 0;
    await shell.openPath(logs);
  }
}

async function onBackendExit() {
  if (quitting) return;
  const restart = await askRetry(
    "El servicio del parqueadero se detuvo",
    "Reinicia la aplicación para continuar. Los datos guardados no se pierden.",
    "Reiniciar"
  );
  if (restart) app.relaunch();
  app.quit();
}

async function launch() {
  if (useDevServer) return createWindow();

  const splash = createSplash(APP_ICON);
  for (;;) {
    try {
      services = startServices(runtimePaths(), {
        onStatus: splash.setStatus,
        onBackendExit: () => void onBackendExit()
      });
      apiUrl = (await services).apiUrl;
      break;
    } catch (error) {
      services = undefined;
      if (quitting) return;
      const retry = await askRetry(
        "No se pudo iniciar Parqueadero La Doce con Primera",
        error instanceof Error ? error.message : String(error),
        "Reintentar"
      );
      if (!retry) return app.quit();
    }
  }
  if (quitting) return;
  // La ventana principal se crea antes de cerrar la de carga para que la app no termine.
  createWindow();
  splash.close();
}

if (!app.requestSingleInstanceLock()) {
  // Dos instancias usarían la misma base de datos.
  app.quit();
} else {
  app.on("second-instance", () => {
    const window = mainWindow ?? BrowserWindow.getAllWindows()[0];
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  void app.whenReady().then(() => {
    registerPrinterIpc();
    if (!useDevServer) {
      Menu.setApplicationMenu(null); // sin atajos de recargar ni de DevTools
      serveInterface();
    }
    return launch();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });

  // Detener la base y el backend antes de salir, aunque todavía estén arrancando.
  let shutdown: Promise<void> | undefined;
  let stopped = false;
  app.on("before-quit", (event) => {
    quitting = true;
    if (stopped || !services) return;
    event.preventDefault(); // también en un segundo intento mientras se apaga
    shutdown ??= services
      .then((running) => running.stop())
      .catch((error) => console.error(error))
      .finally(() => {
        stopped = true;
        app.quit();
      });
  });
}
