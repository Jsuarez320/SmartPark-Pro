// Archivos de la interfaz servidos en app://smartpark (sin "electron": se prueba con node).
import fs from "node:fs/promises";
import path from "node:path";

export const APP_SCHEME = "app";
const APP_HOST = "smartpark";
/** El backend empaquetado solo admite este origen (ver Backend/server.py). */
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/**
 * Traduce una URL app://smartpark/... a un archivo de `distDir`.
 * Las rutas sin extensión son pantallas del router y reciben index.html.
 * Devuelve undefined si no existe o si intenta salir de la carpeta.
 */
export async function resolveAsset(distDir: string, requestUrl: string): Promise<{ file: string; type: string } | undefined> {
  const url = new URL(requestUrl);
  if (url.protocol !== `${APP_SCHEME}:` || url.host !== APP_HOST) return undefined;

  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return undefined;
  }
  const relative = path.extname(pathname) ? `.${pathname}` : "index.html";
  const root = path.resolve(distDir);
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep)) return undefined;

  const isFile = await fs.stat(file).then((s) => s.isFile()).catch(() => false);
  if (!isFile) return undefined;
  return { file, type: CONTENT_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream" };
}
