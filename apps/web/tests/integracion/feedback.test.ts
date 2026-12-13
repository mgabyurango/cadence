// Tarea 1.7: comentarios de las sesiones → análisis de la IA (simulada aquí) → guardado en core.analisis_feedback.
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { pool, rows } from "@/lib/db";
import { analizarCurso, cursosConFeedback, tablaAnalisisExiste } from "@/lib/feedback";
import { hayBase } from "./db";

const conBase = await hayBase();
afterAll(() => pool.end());
afterEach(() => vi.unstubAllGlobals());

const RESPUESTA = {
  temas: [{ tema: "Poca práctica", frecuencia: 3, ejemplo: "Muy teórica." }, { tema: "Horario", frecuencia: 9, ejemplo: "Choca con la hora pico." }],
  acciones_sugeridas: [
    { accion: "Más role play", prioridad: "media", justificacion: "3 comentarios" },
    { accion: "Mover la sesión", prioridad: "alta", justificacion: "9 comentarios" },
  ],
};

describe.skipIf(!conBase)("lo que dicen los servidores", async () => {
  const [{ anio }] = conBase ? await rows<{ anio: number }>("SELECT extract(year FROM max(inicio))::int AS anio FROM core.sesion WHERE inicio <= now()") : [{ anio: 2026 }];

  it("la migración 008 está aplicada", async () => {
    expect(await tablaAnalisisExiste(), "aplica db/008_sigep_feedback.sql (ver README › Migraciones)").toBe(true);
  });

  it("lista cursos con conteos coherentes", async () => {
    const cs = await cursosConFeedback(anio);
    expect(cs.length).toBeGreaterThan(0);
    for (const c of cs) {
      expect(c.n_comentarios).toBeGreaterThanOrEqual(0);
      expect(c.n_sesiones).toBeGreaterThan(0);
    }
  });

  it("analiza, ordena por frecuencia y prioridad, y guarda (sin mandar nombres)", async () => {
    const curso = (await cursosConFeedback(anio)).find((c) => c.n_comentarios >= 10);
    if (!curso) return;
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(RESPUESTA), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const a = await analizarCurso(curso.curso_id, anio, null, "http://ia");
    try {
      const enviado = JSON.parse(fetch.mock.calls[0][1].body);
      expect(enviado.curso).toBe(curso.curso);
      expect(enviado.comentarios.every((c: string) => /^\[(mejorar|aplicaré)\] /.test(c))).toBe(true);
      expect(JSON.stringify(enviado)).not.toMatch(/@demo\.confia|[0-9a-f]{8}-[0-9a-f]{4}-/); // ni correos ni ids
      expect(a.resultado.temas[0].tema).toBe("Horario");
      expect(a.resultado.acciones_sugeridas[0].prioridad).toBe("alta");
      expect(a.n_comentarios).toBe(enviado.comentarios.length);
      const despues = (await cursosConFeedback(anio)).find((c) => c.curso_id === curso.curso_id);
      expect(despues?.analisis?.id).toBe(a.id);
    } finally {
      await pool.query("DELETE FROM core.analisis_feedback WHERE id = $1", [a.id]);
    }
  });

  it("si la IA devuelve algo incompleto, no guarda y explica", async () => {
    const curso = (await cursosConFeedback(anio)).find((c) => c.n_comentarios >= 10);
    if (!curso) return;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ temas: [] }), { status: 200 })));
    const [{ n: antes }] = await rows<{ n: number }>("SELECT count(*)::int AS n FROM core.analisis_feedback");
    await expect(analizarCurso(curso.curso_id, anio, null, "http://ia")).rejects.toThrow(/incompleto \(temas\)/);
    const [{ n: despues }] = await rows<{ n: number }>("SELECT count(*)::int AS n FROM core.analisis_feedback");
    expect(despues).toBe(antes);
  });
});
