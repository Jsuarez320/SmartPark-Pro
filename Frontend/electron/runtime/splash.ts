import { BrowserWindow } from "electron";

const PAGE = `<!doctype html><html lang="es"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<style>
  body { margin: 0; height: 100vh; display: flex; flex-direction: column; align-items: center;
         justify-content: center; gap: 12px; font-family: "Segoe UI", sans-serif;
         background: #0f172a; color: #f8fafc; user-select: none; }
  h1 { margin: 0; font-size: 22px; }
  p { margin: 0; font-size: 13px; color: #94a3b8; }
</style>
<h1>Parqueadero La Doce con Primera</h1><p id="status">Iniciando…</p></html>`;

/** Ventana pequeña que informa el avance del arranque. */
export function createSplash(icon?: string) {
  const window = new BrowserWindow({
    width: 420,
    height: 200,
    frame: false,
    icon,
    resizable: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: false }
  });
  const loaded = window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(PAGE)}`);

  return {
    setStatus(message: string) {
      void loaded
        .then(() => {
          if (window.isDestroyed()) return;
          const script = `document.getElementById("status").textContent = ${JSON.stringify(message)}`;
          return window.webContents.executeJavaScript(script);
        })
        .catch(() => undefined); // la ventana se cerró mientras tanto
    },
    close() {
      if (!window.isDestroyed()) window.destroy();
    }
  };
}
