// Tarea 1.1: las variantes escritas a mano en las encuestas quedan unificadas (db/seed/002_entidades.sql).
import { afterAll, describe, expect, it } from "vitest";
import { pool, rows } from "@/lib/db";
import { anios } from "@/lib/tablero";
import { datosTablero } from "@/lib/tablero-datos";
import { hayBase } from "./db";

const conBase = await hayBase();
afterAll(() => pool.end());

/** Igual que clave() en etl/cargar_encuestas.py: sin tildes, minúsculas, sin puntuación. */
const clave = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

describe.skipIf(!conBase)("entidades unificadas", () => {
  it("no quedan entidades que sean variantes de otra", async () => {
    const r = await rows<{ nombre: string; sector: string | null }>("SELECT nombre, sector FROM core.entidad");
    const claves = r.map((e) => clave(e.nombre));
    expect(new Set(claves).size).toBe(claves.length);
    expect(r.filter((e) => e.sector?.startsWith("No identificado"))).toEqual([]);
  });

  it("los alias escritos a mano apuntan a la entidad oficial", async () => {
    const r = await rows<{ alias: string; nombre: string }>(
      `SELECT a.alias, e.nombre FROM core.entidad_alias a JOIN core.entidad e ON e.id = a.entidad_id
       WHERE a.alias IN ('Hacienda', 'Secretaria de hacienda', 'Acueducto', 'Secretaria de movilidad')`,
    );
    const m = Object.fromEntries(r.map((x) => [x.alias, x.nombre]));
    if (m.Hacienda) expect(m.Hacienda).toBe("Secretaría Distrital de Hacienda - SDH");
    if (m["Secretaria de hacienda"]) expect(m["Secretaria de hacienda"]).toBe("Secretaría Distrital de Hacienda - SDH");
    if (m.Acueducto) expect(m.Acueducto).toBe("Empresa de Acueducto y Alcantarillado de Bogotá ESP");
    if (m["Secretaria de movilidad"]) expect(m["Secretaria de movilidad"]).toBe("Secretaría Distrital de Movilidad - SDM");
  });

  it("toda respuesta de encuesta tiene entidad", async () => {
    const [r] = await rows<{ n: number }>(
      `SELECT count(*)::int AS n FROM staging.encuesta_canal_respuesta r
       WHERE r.entidad_nombre IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM core.entidad_alias a WHERE a.alias = r.entidad_nombre)`,
    );
    expect(r.n).toBe(0);
  });

  it("la línea base no repite entidades", async () => {
    const vista = await rows<{ entidad: string; canal: string; n: number }>(
      "SELECT entidad, canal, count(*)::int AS n FROM analytics.v_linea_base_entidad GROUP BY 1, 2 HAVING count(*) > 1",
    );
    expect(vista).toEqual([]);
    const d = await datosTablero((await anios())[0]);
    const llaves = d.lineaBase.map((x) => `${x[0]}|${x[1]}`);
    expect(new Set(llaves).size).toBe(llaves.length);
  });

  it("solo entidades activas tienen personas simuladas", async () => {
    const [r] = await rows<{ n: number }>(
      "SELECT count(*)::int AS n FROM core.vinculacion v JOIN core.entidad e ON e.id = v.entidad_id WHERE NOT e.activa",
    );
    expect(r.n).toBe(0);
  });
});
