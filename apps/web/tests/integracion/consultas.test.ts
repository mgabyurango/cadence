// Corre todas las consultas de los tableros y del informe contra la base local.
// Atrapa errores de SQL (columnas o alias que no existen) antes de que lleguen a la pantalla.
import { afterAll, describe, expect, it, vi } from "vitest";
import { pool, rows } from "@/lib/db";
import { generarInforme, hechosEntidad, obtenerInforme, ultimosInformes } from "@/lib/informes";
import { anios, asistenciaSemanal, certificadosAcumulados, indicadores, porCurso, porEntidad, resumen, trayectoria } from "@/lib/tablero";
import { datosTablero } from "@/lib/tablero-datos";
import { INFORME_OK } from "../fixtures";
import { hayBase } from "./db";

const conBase = await hayBase();
afterAll(() => pool.end());

describe.skipIf(!conBase)("tablero de la Secretaría", async () => {
  const anio = conBase ? (await anios())[0] : 2026;
  const f = { anio, sector: null, entidadId: null };

  it("resumen: los conteos son coherentes", async () => {
    const r = await resumen(f);
    expect(r.planta).toBeGreaterThan(0);
    expect(r.entrenados).toBeLessThanOrEqual(r.planta);
    expect(r.una + r.a_un_paso + r.certificables).toBe(r.entrenados);
    expect(r.cubiertos).toBeLessThanOrEqual(r.meta);
    expect(r.cubiertos).toBeLessThanOrEqual(r.certificados);
  });

  it("todas las consultas responden", async () => {
    const [ent, sem, acum, cur, ind] = await Promise.all([porEntidad(f), asistenciaSemanal(f), certificadosAcumulados(f), porCurso(f), indicadores(f)]);
    expect(ent.length).toBeGreaterThan(0);
    expect(sem.length).toBeGreaterThan(0);
    expect(acum.at(-1)!.certificados).toBeGreaterThanOrEqual(acum[0].certificados);
    expect(cur.length).toBeGreaterThan(0);
    expect(ind.con_acceso).toBeGreaterThanOrEqual(0);
  });

  it("datos del tablero interactivo: índices válidos", async () => {
    const d = await datosTablero(anio);
    expect(d.personas.length).toBeGreaterThan(0);
    for (const p of d.personas.slice(0, 500)) expect(d.entidades[p[0]]).toBeDefined();
    for (const a of d.asistencias.slice(0, 500)) {
      expect(d.personas[a[0]]).toBeDefined();
      expect(d.semanas[a[1]]).toBeDefined();
      expect(d.cursos[a[3]]).toBeDefined();
    }
    // Debe poder viajar al navegador
    expect(() => JSON.stringify(d)).not.toThrow();
  });

  it("trayectoria de una persona", async () => {
    const [p] = await rows<{ persona_id: string }>(`SELECT persona_id FROM core.asistencia LIMIT 1`);
    const t = await trayectoria(p.persona_id);
    expect(t?.acciones.length).toBeGreaterThan(0);
  });
});

describe.skipIf(!conBase)("informes por entidad", async () => {
  const anio = conBase ? (await anios())[0] : 2026;

  it("los hechos se calculan para TODAS las entidades sin error", async () => {
    const ents = await porEntidad({ anio, sector: null, entidadId: null });
    for (const e of ents) {
      const h = await hechosEntidad(e.entidad_id, anio);
      expect(h, e.entidad).not.toBeNull();
      expect(h!.hechos.personas_que_atienden).toBe(e.planta);
      expect(h!.hechos.certificadas).toBe(e.certificados);
      expect(h!.hechos.faltan_para_meta).toBeGreaterThanOrEqual(0);
    }
  });

  it("generar guarda el informe con los hechos que vio la IA (IA simulada)", async () => {
    const [e] = await porEntidad({ anio, sector: null, entidadId: null });
    const [autor] = await rows<{ persona_id: string }>(`SELECT persona_id FROM core.rol_usuario WHERE rol = 'equipo_central' LIMIT 1`);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(INFORME_OK), { status: 200 })));
    let id: number | undefined;
    try {
      const inf = await generarInforme(e.entidad_id, anio, autor?.persona_id ?? null!);
      id = inf.id;
      expect(inf.contenido.titular).toBe(INFORME_OK.titular);
      expect(inf.metricas).toHaveProperty("certificadas", e.certificados);
      expect((await obtenerInforme(inf.id))?.entidad_id).toBe(e.entidad_id);
      expect((await ultimosInformes([e.entidad_id]))[0].id).toBe(inf.id);
      // las fechas llegan como texto (el navegador las formatea con lib/formato)
      expect(typeof inf.creado_en).toBe("string");
    } finally {
      vi.unstubAllGlobals();
      if (id) await rows(`DELETE FROM core.informe_entidad WHERE id = $1`, [id]);
    }
  });
});
