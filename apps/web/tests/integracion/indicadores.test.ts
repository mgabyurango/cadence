// Tarea 1.3: analytics.v_indicadores (db/007_indicadores.sql) — una fila por indicador con valor, línea base y meta.
import { afterAll, describe, expect, it } from "vitest";
import { pool, rows } from "@/lib/db";
import { hayBase } from "./db";

const conBase = await hayBase();
afterAll(() => pool.end());

type Fila = {
  indicador: string; valor: string | null; linea_base: string | null; meta: string | null;
  cumple: boolean | null; sentido: string; fuente_valor: string; cambio_pct: string | null;
};

describe.skipIf(!conBase)("indicadores del reto", () => {
  it("la migración 007 está aplicada", async () => {
    const [r] = await rows<{ ok: string | null }>("SELECT to_regclass('analytics.v_indicadores')::text AS ok");
    expect(r.ok, "aplica db/007_indicadores.sql (ver README › Migraciones)").not.toBeNull();
  });

  it("una fila por indicador, con los 4 del reto", async () => {
    const f = await rows<Fila>("SELECT * FROM analytics.v_indicadores");
    const claves = f.map((x) => x.indicador);
    expect(new Set(claves).size).toBe(claves.length);
    for (const k of ["uso_activo", "recordacion", "recurrentes", "satisfaccion"]) expect(claves).toContain(k);
  });

  it("cumple y cambio_pct son coherentes con valor, meta y sentido", async () => {
    for (const x of await rows<Fila>("SELECT * FROM analytics.v_indicadores")) {
      const v = x.valor === null ? null : Number(x.valor);
      const m = x.meta === null ? null : Number(x.meta);
      const b = x.linea_base === null ? null : Number(x.linea_base);
      if (v === null || m === null) expect(x.cumple).toBeNull();
      else expect(x.cumple).toBe(x.sentido === "subir" ? v >= m : v <= m);
      if (v !== null && b) expect(Number(x.cambio_pct)).toBeCloseTo((100 * (v - b)) / b, 0);
      expect(["real", "simulado", "sin datos"]).toContain(x.fuente_valor);
      if (v === null) expect(x.fuente_valor).toBe("sin datos");
    }
  });

  it("un año sin datos devuelve todas las filas vacías, no se rompe", async () => {
    const f = await rows<Fila>("SELECT * FROM analytics.indicadores(1999)");
    expect(f.length).toBe(7);
    expect(f.filter((x) => x.indicador !== "casos_publicados").every((x) => x.valor === null || Number(x.valor) === 0)).toBe(true);
  });

  it("lo que sale de personas simuladas queda marcado", async () => {
    const f = await rows<Fila>("SELECT * FROM analytics.v_indicadores WHERE indicador IN ('uso_activo', 'trato_bajo')");
    const [s] = await rows<{ hay: boolean }>("SELECT EXISTS (SELECT 1 FROM core.calificacion_ciudadana q JOIN core.persona p ON p.id = q.persona_id WHERE p.correo LIKE 'sim-%') AS hay");
    if (s.hay) for (const x of f) expect(x.fuente_valor).toBe("simulado");
  });
});
