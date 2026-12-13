// Regresión: formatear fechas o números con toLocale* en un componente de cliente rompe la hidratación
// (Node y el navegador traen datos de idioma distintos). Usa src/lib/formato.ts.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
}

describe("componentes de cliente", () => {
  const src = join(__dirname, "../../src");
  const cliente = archivos(src).filter((p) => /^["']use client["']/m.test(readFileSync(p, "utf8")));
  // También los módulos que importan los componentes de cliente para formatear
  const compartidos = ["components/tablero/tema.ts", "components/tablero-ui.tsx", "lib/formato.ts", "lib/informe-texto.ts", "lib/diagnostico.ts"].map((p) => join(src, p));

  it("existen (sanity check)", () => {
    expect(cliente.length).toBeGreaterThan(5);
  });
  it.each([...cliente, ...compartidos].map((p) => [p.replace(src, "src")]))("%s no usa toLocaleString / toLocaleDateString", (rel) => {
    const codigo = readFileSync(join(src, rel.replace(/^src/, "")), "utf8").replace(/\/\/.*$/gm, "");
    expect(codigo).not.toMatch(/\.toLocale(Date|Time)?String\(/);
  });
});
