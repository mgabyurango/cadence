// Flujo completo del sistema académico v2 contra la base: Fundamentos → diploma → diagnóstico → ruta →
// aprobaciones → diploma Cultivando (idempotente). Crea una persona de prueba @demo.confia y la borra al final.
import { randomBytes } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { FIXTURES } from "@/lib/academico/datos";
import { FUNDAMENTOS } from "@/lib/academico/motor";
import {
  aceptarRuta,
  aprobarActividad,
  certificarCultivando,
  enviarDiagnostico,
  fundamentosDe,
  guardarBorrador,
  borrador,
  progresoRuta,
  registrarIntegradora,
} from "@/lib/academico/servidor";
import { pool, rows } from "@/lib/db";

async function hayAcademico(): Promise<boolean> {
  try {
    const [r] = await rows<{ n: number }>(`SELECT count(*)::int AS n FROM academico.curso`);
    return r.n > 0;
  } catch {
    return false;
  }
}

const conBase = await hayAcademico();
let personaId = "";

afterAll(async () => {
  if (personaId) {
    for (const t of ["ua_consumo", "diploma", "ruta", "actividad_aprobada", "evaluacion_integradora"])
      await rows(`DELETE FROM academico.${t} WHERE persona_id = $1`, [personaId]);
    await rows(`DELETE FROM academico.resultado_familia WHERE intento_id IN (SELECT id FROM academico.diagnostico_intento WHERE persona_id = $1)`, [personaId]);
    await rows(`DELETE FROM academico.diagnostico_intento WHERE persona_id = $1`, [personaId]);
    await rows(`DELETE FROM core.evento_luces WHERE persona_id = $1`, [personaId]);
    await rows(`DELETE FROM core.certificacion WHERE persona_id = $1`, [personaId]);
    await rows(`DELETE FROM core.persona WHERE id = $1`, [personaId]);
  }
  await pool.end();
});

describe.skipIf(!conBase)("sistema académico v2 (base de datos)", () => {
  const laura = FIXTURES[0];
  const envio = {
    contexto: { A02: "gestor_territorial", A03: ["Territorio"], A04: "Diariamente", A05: ["Territorio"] },
    q: laura.answers,
    r: laura.reflection as Record<string, number | null>,
    m: laura.motivation,
    intereses: laura.interests,
    modalidades: ["sin_preferencia"],
  };

  it("crea una persona de prueba", async () => {
    const [p] = await rows<{ id: string }>(
      `INSERT INTO core.persona (documento_hash, nombre_mostrar, correo) VALUES ($1, 'Laura (prueba)', $2) RETURNING id`,
      [randomBytes(32), `laura-${randomBytes(3).toString("hex")}@demo.confia`],
    );
    personaId = p.id;
  });

  it("no deja hacer el diagnóstico sin Fundamentos", async () => {
    await expect(enviarDiagnostico(personaId, envio)).rejects.toThrow(/Fundamentos/);
  });

  it("F-TEC-01 va primero y los talleres no se aprueban virtuales", async () => {
    await expect(aprobarActividad(personaId, "F-TEC-02", { fuente: "evaluacion", puntaje: 0.9 })).rejects.toThrow(/F-TEC-01/);
    await aprobarActividad(personaId, "F-TEC-01", { fuente: "evaluacion", puntaje: 0.85 });
    await expect(aprobarActividad(personaId, "F-SOC-01", { fuente: "asistencia_rubrica", modalidad: "virtual_sincronica" })).rejects.toThrow(/presenciales/);
    await expect(aprobarActividad(personaId, "F-TEC-02", { fuente: "evaluacion", puntaje: 0.7 })).rejects.toThrow(/80/);
  });

  it("emite el diploma de Fundamentos al completar todo, una sola vez", async () => {
    for (const f of FUNDAMENTOS.slice(1))
      await aprobarActividad(personaId, f.id, f.taller ? { fuente: "asistencia_rubrica", modalidad: "presencial" } : { fuente: "evaluacion", puntaje: 0.9 });
    expect((await fundamentosDe(personaId)).completo).toBe(false); // falta la integradora
    const r = await registrarIntegradora(personaId, 0.92, 0);
    expect(r.diplomaFundamentos).toMatch(/^FUN-/);
    const otra = await registrarIntegradora(personaId, 0.95, 0);
    expect(otra.diplomaFundamentos).toBeNull();
    const [p] = await rows<{ n: number }>(`SELECT count(*)::int AS n FROM core.evento_luces WHERE persona_id = $1 AND motivo = 'diploma_fundamental'`, [personaId]);
    expect(p.n).toBe(1);
    // Certificación v2: el diploma queda registrado como certificación del año (db/012)
    const [c] = await rows<{ codigo: string }>(`SELECT codigo_verificacion AS codigo FROM core.certificacion WHERE persona_id = $1`, [personaId]);
    expect(c.codigo).toBe(r.diplomaFundamentos);
  });

  it("guarda avance del diagnóstico", async () => {
    await guardarBorrador(personaId, { contexto: envio.contexto, q: { Q01: "B" } });
    expect((await borrador(personaId))?.respuestas.q).toEqual({ Q01: "B" });
  });

  it("el diagnóstico de Laura produce la ruta esperada y se guarda", async () => {
    const d = await enviarDiagnostico(personaId, envio);
    expect(d.ruta.seleccion).toEqual(laura.expected.route_example);
    expect(d.ruta.uaTotal).toBe(12);
    expect(await borrador(personaId)).toBeNull();
    const [n] = await rows<{ n: number }>(`SELECT count(*)::int AS n FROM academico.resultado_familia WHERE intento_id = $1`, [d.intentoId]);
    expect(n.n).toBe(19);
  });

  it("no certifica sin aceptar ni aprobar la ruta", async () => {
    await expect(certificarCultivando(personaId)).rejects.toThrow(/acepta/);
    await aceptarRuta(personaId);
    await expect(certificarCultivando(personaId)).rejects.toThrow(/falta/);
  });

  it("certifica al aprobar la ruta, y reintentar no duplica", async () => {
    for (const id of laura.expected.route_example) await aprobarActividad(personaId, id, { fuente: "simulado" });
    const p = await progresoRuta(personaId);
    expect(p?.certificable).toBe(true);
    const a = await certificarCultivando(personaId);
    const b = await certificarCultivando(personaId);
    expect(a.nuevo).toBe(true);
    expect(b).toEqual({ codigo: a.codigo, numero: 1, nuevo: false });
    const [c] = await rows<{ n: number }>(`SELECT count(*)::int AS n FROM academico.ua_consumo WHERE persona_id = $1`, [personaId]);
    expect(c.n).toBe(6);
  });

  it("un nuevo diagnóstico no reutiliza cursos ya consumidos", async () => {
    const d = await enviarDiagnostico(personaId, envio);
    for (const id of laura.expected.route_example) expect(d.ruta.seleccion).not.toContain(id);
  });
});

describe.skipIf(!conBase)("certificación v2 en el tablero", () => {
  it("academico.nivel da 0–3 y es coherente con los pasos", async () => {
    const r = await rows<{ n: number; pasos_fundamentos: number }>(`SELECT n, pasos_fundamentos FROM academico.nivel(2026)`);
    for (const x of r) {
      expect([0, 1, 2, 3]).toContain(x.n);
      if (x.pasos_fundamentos === 9) expect(x.n).toBeGreaterThanOrEqual(2);
    }
  });
});
