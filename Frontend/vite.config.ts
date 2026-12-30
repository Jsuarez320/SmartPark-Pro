import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// La política de index.html permite lo que Vite necesita en desarrollo. La compilada no:
// sin scripts en línea ni eval, y solo conexiones al propio equipo.
const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "connect-src 'self' http://127.0.0.1:* http://localhost:*",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'"
].join("; ");

function productionCsp(): Plugin {
  return {
    name: "smartpark-production-csp",
    apply: "build",
    transformIndexHtml(html) {
      const meta = /(<meta http-equiv="Content-Security-Policy" content=")[^"]*(")/;
      if (!meta.test(html)) throw new Error("index.html ya no declara la Content-Security-Policy");
      return html.replace(meta, `$1${PRODUCTION_CSP}$2`);
    }
  };
}

export default defineConfig({
  plugins: [react(), productionCsp()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src")
    }
  },
  server: {
    port: 5173,
    strictPort: false
  }
});
