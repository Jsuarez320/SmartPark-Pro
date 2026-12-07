import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { resolveAsset } from "./appProtocol.js";

describe("protocolo app://", () => {
  let base: string;
  let dist: string;

  before(async () => {
    base = await fs.mkdtemp(path.join(os.tmpdir(), "smartpark-protocolo-"));
    dist = path.join(base, "dist");
    await fs.mkdir(path.join(dist, "assets"), { recursive: true });
    await fs.writeFile(path.join(dist, "index.html"), "<!doctype html>");
    await fs.writeFile(path.join(dist, "assets/app.js"), "");
    await fs.writeFile(path.join(base, "secreto.txt"), "fuera de dist");
  });
  after(() => fs.rm(base, { recursive: true, force: true }));

  it("entrega los archivos compilados con su tipo", async () => {
    const asset = await resolveAsset(dist, "app://smartpark/assets/app.js");
    assert.equal(asset?.file, path.join(dist, "assets", "app.js"));
    assert.match(asset!.type, /^text\/javascript/);
  });

  it("las rutas del router reciben index.html", async () => {
    for (const route of ["", "/", "/login", "/mensualidades", "/caja?x=1"]) {
      const asset = await resolveAsset(dist, `app://smartpark${route}`);
      assert.equal(asset?.file, path.join(dist, "index.html"), route);
    }
  });

  it("no sale de la carpeta ni atiende otros anfitriones", async () => {
    for (const url of [
      "app://smartpark/..%2Fsecreto.txt",
      "app://smartpark/%2e%2e%5csecreto.txt",
      "app://smartpark/assets/..%2F..%2Fsecreto.txt",
      "app://otro/index.html",
      "app://smartpark/no-existe.js",
      "app://smartpark/%zz.js",
    ]) {
      assert.equal(await resolveAsset(dist, url), undefined, url);
    }
  });
});
