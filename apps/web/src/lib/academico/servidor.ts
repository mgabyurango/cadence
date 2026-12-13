import "server-only";

// Persistencia del sistema académico v2. Las reglas están en motor.ts; aquí solo se leen entradas,
// se llama al motor y se guardan resultados y snapshots en transacciones.
import { randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import { pool, rows } from "@/lib/db";
import { rolMapeado } from "./datos";
import {
  type Actividad,
  type Banco,
  type Ciudadano,
  type FamiliaId,
  type Respuestas,
  type Ruta,
  FUNDAMENTOS,
  PUNTOS,
  REGLAS,
  aprobadoDigital,
  diagnosticar,
  estadoCertificacion,
  estadoFundamentos,
  puedeIniciar,
  validarRespuestas,
  validarSeleccion,
} from "./motor";

export class ErrorAcademico extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** Correspondencia propuesta encuesta → familia (§6). Solo columnas que existen hoy; pendiente de validar con EHS. */
export const MAPEO_CIUDADANO: Record<string, FamiliaId> = { claridad: "TEC-04", trato: "SOC-05" };

type Contexto = { A01?: number | null; A02?: string | null; A03?: string[]; A04?: string | null; A05?: string[] };
export type EnvioDiagnostico = {
  contexto: Contexto;
  q: Record<string, string>;
  r: Record<string, number | null>;
  m: (number | null)[];
  intereses: FamiliaId[];
  modalidades: string[];
};

async function tx<T>(fn: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const r = await fn(db);
    await db.query("COMMIT");
    return r;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}

async function darPuntos(db: PoolClient, personaId: string, motivo: keyof typeof PUNTOS, referencia: string) {
  const r = await db.query(
    `INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso)
     VALUES ($1, $2, $3, $4, to_char(now(), 'IYYY-"W"IW'))
     ON CONFLICT (persona_id, motivo, referencia) DO NOTHING`,
    [personaId, motivo, PUNTOS[motivo], referencia],
  );
  return r.rowCount ? PUNTOS[motivo] : 0;
}

// ---------- Catálogo ----------
type FilaCurso = {
  id: string;
  nombre: string;
  programa: string;
  categoria: string | null;
  familia_id: string | null;
  secundarias: string[];
  formato: string;
  modalidades: string[];
  ua: string;
  inspiracion: boolean;
  estado: string;
  sintetico: boolean;
  disponible_desde: string | null;
  contenidos: string | null;
  criterio_aprobacion: string | null;
  fuentes: { documento: string; ubicacion: string; verificado: boolean }[];
  duracion_min: number | null;
};

export async function cursos(filtro: { programa?: string; estado?: string } = {}): Promise<FilaCurso[]> {
  return rows<FilaCurso>(
    `SELECT id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, ua::text, inspiracion, estado,
            sintetico, disponible_desde::text, contenidos, criterio_aprobacion, fuentes, duracion_min
     FROM academico.curso
     WHERE ($1::text IS NULL OR programa = $1) AND ($2::text IS NULL OR estado = $2)
     ORDER BY programa, id`,
    [filtro.programa ?? null, filtro.estado ?? null],
  );
}

/** Actividades elegibles para rutas: Cultivando y experiencias publicadas, con UA > 0. */
export async function catalogoRutas(): Promise<Actividad[]> {
  const fs = await rows<FilaCurso>(
    `SELECT id, nombre, programa, familia_id, secundarias, formato, ua::text, inspiracion, estado, disponible_desde::text
     FROM academico.curso WHERE programa IN ('cultivando','miercoles') AND estado = 'publicado'`,
  );
  const horizonte = Date.now() + 180 * 864e5;
  return fs.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    familia: c.familia_id,
    secundarias: c.secundarias,
    ua: Number(c.ua),
    formato: c.formato,
    inspiracion: c.inspiracion,
    disponible: !c.disponible_desde || Date.parse(c.disponible_desde) <= horizonte,
    publicada: true,
    fecha: c.disponible_desde,
  }));
}

export async function bancoActivo(): Promise<Banco & Record<string, unknown>> {
  const [v] = await rows<{ banco: Banco & Record<string, unknown> }>(`SELECT banco FROM academico.diagnostico_version WHERE activa ORDER BY creada_en DESC LIMIT 1`);
  if (!v) throw new ErrorAcademico("No hay una versión activa del diagnóstico. Carga db/seed/003_academico.sql", 500);
  return v.banco;
}

// ---------- Aprobaciones y Fundamentos ----------
async function aprobadasDe(personaId: string, db?: PoolClient): Promise<string[]> {
  const q = `SELECT curso_id FROM academico.actividad_aprobada WHERE persona_id = $1`;
  const r = db ? (await db.query<{ curso_id: string }>(q, [personaId])).rows : await rows<{ curso_id: string }>(q, [personaId]);
  return r.map((x) => x.curso_id);
}
async function consumidasDe(personaId: string, db?: PoolClient): Promise<string[]> {
  const q = `SELECT curso_id FROM academico.ua_consumo WHERE persona_id = $1`;
  const r = db ? (await db.query<{ curso_id: string }>(q, [personaId])).rows : await rows<{ curso_id: string }>(q, [personaId]);
  return r.map((x) => x.curso_id);
}

export async function fundamentosDe(personaId: string) {
  const aprobados = (await aprobadasDe(personaId)).filter((id) => id.startsWith("F-"));
  const [integradora] = await rows<{ puntaje: string; errores_criticos: number }>(
    `SELECT puntaje::text, errores_criticos FROM academico.evaluacion_integradora WHERE persona_id = $1 ORDER BY intento DESC LIMIT 1`,
    [personaId],
  );
  const [diploma] = await rows<{ codigo: string; emitido_en: string }>(
    `SELECT codigo, emitido_en::text FROM academico.diploma WHERE persona_id = $1 AND programa = 'fundamentos'`,
    [personaId],
  );
  const estado = estadoFundamentos({ aprobados, integradora: integradora ? { puntaje: Number(integradora.puntaje), erroresCriticos: integradora.errores_criticos } : null });
  return { ...estado, aprobados, integradora: integradora ? Number(integradora.puntaje) : null, diploma: diploma ?? null, cursos: FUNDAMENTOS };
}

const codigo = (prefijo: string) => `${prefijo}-${new Date().getFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;

async function emitirFundamentosSiCorresponde(db: PoolClient, personaId: string): Promise<string | null> {
  const aprobados = (await aprobadasDe(personaId, db)).filter((id) => id.startsWith("F-"));
  const { rows: [i] } = await db.query<{ puntaje: string; errores_criticos: number }>(
    `SELECT puntaje::text, errores_criticos FROM academico.evaluacion_integradora WHERE persona_id = $1 ORDER BY intento DESC LIMIT 1`,
    [personaId],
  );
  const e = estadoFundamentos({ aprobados, integradora: i ? { puntaje: Number(i.puntaje), erroresCriticos: i.errores_criticos } : null });
  if (!e.completo) return null;
  const r = await db.query<{ codigo: string }>(
    `INSERT INTO academico.diploma (persona_id, programa, numero, codigo) VALUES ($1, 'fundamentos', 1, $2)
     ON CONFLICT DO NOTHING RETURNING codigo`,
    [personaId, codigo("FUN")],
  );
  if (r.rowCount) await darPuntos(db, personaId, "diploma_fundamental", "fundamentos");
  return r.rows[0]?.codigo ?? null;
}

/**
 * Registra que una persona aprobó un curso o experiencia. Repetirla no suma nada (idempotente).
 * `fuente = 'simulado'` es para la demo y queda marcado así.
 */
export async function aprobarActividad(
  personaId: string,
  cursoId: string,
  opts: { fuente: "evaluacion" | "rubrica" | "asistencia_rubrica" | "manual_ehs" | "simulado"; puntaje?: number | null; modalidad?: string },
) {
  return tx(async (db) => {
    const { rows: [c] } = await db.query<{ programa: string; formato: string; estado: string; modalidades: string[] }>(
      `SELECT programa, formato, estado, modalidades FROM academico.curso WHERE id = $1`,
      [cursoId],
    );
    if (!c) throw new ErrorAcademico("El curso no existe", 404);
    if (c.estado !== "publicado") throw new ErrorAcademico("El curso no está publicado");
    const aprobados = await aprobadasDe(personaId, db);
    if (c.programa === "fundamentos") {
      if (!puedeIniciar(cursoId, aprobados)) throw new ErrorAcademico("Primero se aprueba F-TEC-01 · Conoce tu Distrito");
      const taller = c.formato === "taller";
      if (taller && opts.modalidad && opts.modalidad !== "presencial") throw new ErrorAcademico("Los talleres de Fundamentos son solo presenciales");
      if (!taller && opts.fuente === "evaluacion" && !aprobadoDigital(opts.puntaje ?? 0)) throw new ErrorAcademico("Se aprueba con 80 % o más");
    }
    const ins = await db.query(
      `INSERT INTO academico.actividad_aprobada (persona_id, curso_id, puntaje, fuente) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [personaId, cursoId, opts.puntaje ?? null, opts.fuente],
    );
    let puntos = 0;
    if (ins.rowCount) {
      const motivo: keyof typeof PUNTOS =
        c.programa === "fundamentos"
          ? c.formato === "taller" ? "taller_fundamental" : "fundamental_digital"
          : (opts.modalidad ?? c.modalidades[0]) === "presencial" ? "complementario_presencial" : "complementario_virtual";
      puntos = await darPuntos(db, personaId, motivo, `curso:${cursoId}`);
    }
    const diploma = c.programa === "fundamentos" ? await emitirFundamentosSiCorresponde(db, personaId) : null;
    return { nueva: !!ins.rowCount, puntos, diplomaFundamentos: diploma };
  });
}

export async function registrarIntegradora(personaId: string, puntaje: number, erroresCriticos: number, fuente = "evaluacion") {
  return tx(async (db) => {
    await db.query(
      `INSERT INTO academico.evaluacion_integradora (persona_id, intento, puntaje, errores_criticos, fuente)
       VALUES ($1, coalesce((SELECT max(intento) FROM academico.evaluacion_integradora WHERE persona_id = $1), 0) + 1, $2, $3, $4)`,
      [personaId, puntaje, erroresCriticos, fuente],
    );
    return { diplomaFundamentos: await emitirFundamentosSiCorresponde(db, personaId) };
  });
}

// ---------- Diagnóstico ----------
export async function borrador(personaId: string) {
  const [b] = await rows<{ id: string; contexto: Contexto; respuestas: Partial<EnvioDiagnostico> }>(
    `SELECT id::text, contexto, respuestas FROM academico.diagnostico_intento WHERE persona_id = $1 AND estado = 'borrador'`,
    [personaId],
  );
  return b ?? null;
}

export async function guardarBorrador(personaId: string, envio: Partial<EnvioDiagnostico>) {
  const banco = await bancoActivo();
  const { contexto = {}, ...respuestas } = envio;
  await rows(
    `INSERT INTO academico.diagnostico_intento (persona_id, version_id, contexto, respuestas) VALUES ($1, $2, $3, $4)
     ON CONFLICT (persona_id) WHERE estado = 'borrador'
     DO UPDATE SET contexto = EXCLUDED.contexto, respuestas = EXCLUDED.respuestas, actualizado_en = now()`,
    [personaId, banco.version, contexto, respuestas],
  );
}

async function ciudadanoDe(personaId: string): Promise<Record<FamiliaId, Ciudadano>> {
  const out: Record<FamiliaId, Ciudadano> = {};
  for (const [col, fam] of Object.entries(MAPEO_CIUDADANO)) {
    const [r] = await rows<{ prom: string | null; n: number }>(
      `SELECT avg(${col})::text AS prom, count(${col})::int AS n FROM core.calificacion_ciudadana
       WHERE persona_id = $1 AND en > now() - interval '90 days'`,
      [personaId],
    );
    if (r?.prom) out[fam] = { average: Number(r.prom), n: r.n };
  }
  return out;
}

/** Envía el diagnóstico: calcula puntajes y ruta con el motor (sin LLM) y guarda snapshot. */
export async function enviarDiagnostico(personaId: string, envio: EnvioDiagnostico) {
  const f = await fundamentosDe(personaId);
  if (!f.completo) throw new ErrorAcademico("El diagnóstico se activa al terminar Fundamentos de la Confianza", 409);
  const banco = await bancoActivo();
  const resp: Respuestas = {
    q: envio.q,
    r: envio.r,
    m: envio.m,
    intereses: envio.intereses ?? [],
    rol: rolMapeado(envio.contexto?.A02),
    ciudadano: await ciudadanoDe(personaId),
  };
  const errores = validarRespuestas(banco, resp);
  if (errores.length) throw new ErrorAcademico(`Faltan respuestas: ${errores.slice(0, 5).join("; ")}${errores.length > 5 ? "…" : ""}`);
  const excluidas = [...(await aprobadasDe(personaId)), ...(await consumidasDe(personaId))];
  const d = diagnosticar(banco, resp, await catalogoRutas(), excluidas);
  const P = new Map(d.prioridades.map((p) => [p.familia, p.P]));

  return tx(async (db) => {
    const { contexto, ...respuestas } = envio;
    const { rows: [intento] } = await db.query<{ id: string }>(
      `INSERT INTO academico.diagnostico_intento (persona_id, version_id, estado, contexto, respuestas, enviado_en)
       VALUES ($1, $2, 'enviado', $3, $4, now()) RETURNING id::text`,
      [personaId, banco.version, contexto, respuestas],
    );
    await db.query(`DELETE FROM academico.diagnostico_intento WHERE persona_id = $1 AND estado = 'borrador'`, [personaId]);
    for (const r of d.resultados) {
      await db.query(
        `INSERT INTO academico.resultado_familia (intento_id, familia_id, k, r, c, s, p, nivel, incierta, discrepancia, fuentes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [intento.id, r.familia, r.K, r.R, r.C, r.S, P.get(r.familia), r.nivel, r.incierta, r.discrepancia, r.fuentes],
      );
    }
    // Nueva ruta: la anterior queda en el historial; su progreso aprobado se conserva (no se recalcula).
    await db.query(`UPDATE academico.ruta SET estado = 'reemplazada' WHERE persona_id = $1 AND estado IN ('propuesta','aceptada')`, [personaId]);
    const snapshot = { ...d.ruta, prioridades: d.prioridades, ciudadanoUsado: Object.keys(resp.ciudadano ?? {}), rol: resp.rol, modalidades: envio.modalidades };
    const { rows: [ruta] } = await db.query<{ id: string }>(
      `INSERT INTO academico.ruta (persona_id, intento_id, version_reglas, estado_oferta, motivacion, inspiracion_requerida, snapshot)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id::text`,
      [personaId, intento.id, REGLAS.version, d.ruta.estado, d.motivacion, d.ruta.inspiracionRequerida, snapshot],
    );
    return { intentoId: intento.id, rutaId: ruta.id, ruta: d.ruta };
  });
}

// ---------- Ruta ----------
export type RutaGuardada = { id: string; estado: string; snapshot: Ruta & { prioridades: { familia: string; P: number; S: number | null }[]; ciudadanoUsado?: string[] }; eleccion: Record<string, string> | null; creada_en: string };

export async function rutaVigente(personaId: string): Promise<RutaGuardada | null> {
  const [r] = await rows<RutaGuardada>(
    `SELECT id::text, estado, snapshot, eleccion, creada_en::text FROM academico.ruta
     WHERE persona_id = $1 AND estado IN ('propuesta','aceptada','certificada') ORDER BY creada_en DESC LIMIT 1`,
    [personaId],
  );
  return r ?? null;
}

export async function resultadosDe(intentoId: string) {
  return rows<{ familia_id: string; nombre: string; categoria: string; s: number | null; k: number; r: number | null; c: number | null; p: number; nivel: string; incierta: boolean; discrepancia: boolean }>(
    `SELECT rf.familia_id, f.nombre, f.categoria, rf.s, rf.k, rf.r, rf.c, rf.p, rf.nivel, rf.incierta, rf.discrepancia
     FROM academico.resultado_familia rf JOIN academico.familia f ON f.id = rf.familia_id
     WHERE rf.intento_id = $1 ORDER BY rf.p DESC, rf.familia_id`,
    [intentoId],
  );
}

/** Rutas sugeridas vs. objetivos: la persona puede elegir otra alternativa por objetivo si llega a 12 UA. */
export async function aceptarRuta(personaId: string, eleccion?: Record<FamiliaId, string>) {
  const r = await rutaVigente(personaId);
  if (!r || r.estado === "certificada") throw new ErrorAcademico("No hay una ruta vigente", 404);
  const final = eleccion ?? Object.fromEntries(r.snapshot.objetivos.map((o) => [o.familia, o.sugerida]));
  const v = validarSeleccion(r.snapshot, final);
  if (!v.ok) throw new ErrorAcademico(v.problemas.join(" · "));
  await rows(`UPDATE academico.ruta SET estado = 'aceptada', eleccion = $2, aceptada_en = coalesce(aceptada_en, now()) WHERE id = $1`, [r.id, final]);
  return { ua: v.ua };
}

export async function progresoRuta(personaId: string) {
  const r = await rutaVigente(personaId);
  if (!r) return null;
  const e = estadoCertificacion(r.snapshot, await aprobadasDe(personaId), await consumidasDe(personaId), await catalogoRutas());
  return { ruta: r, ...e };
}

/** Emite el diploma Cultivando Confianza. Transaccional e idempotente: reintentar devuelve el mismo diploma. */
export async function certificarCultivando(personaId: string) {
  return tx(async (db) => {
    const { rows: [r] } = await db.query<{ id: string; estado: string; snapshot: Ruta }>(
      `SELECT id::text, estado, snapshot FROM academico.ruta WHERE persona_id = $1 AND estado IN ('aceptada','certificada')
       ORDER BY creada_en DESC LIMIT 1 FOR UPDATE`,
      [personaId],
    );
    if (!r) throw new ErrorAcademico("Primero acepta tu ruta", 409);
    const { rows: [ya] } = await db.query<{ codigo: string; numero: number }>(`SELECT codigo, numero FROM academico.diploma WHERE ruta_id = $1`, [r.id]);
    if (ya) return { ...ya, nuevo: false };
    const { rows: cat } = await db.query<{ id: string; familia_id: string | null; ua: string; formato: string; inspiracion: boolean }>(
      `SELECT id, familia_id, ua::text, formato, inspiracion FROM academico.curso`,
    );
    const catalogo: Actividad[] = cat.map((c) => ({ id: c.id, familia: c.familia_id, ua: Number(c.ua), formato: c.formato, inspiracion: c.inspiracion, disponible: true }));
    const e = estadoCertificacion(r.snapshot, await aprobadasDe(personaId, db), await consumidasDe(personaId, db), catalogo);
    if (!e.certificable) throw new ErrorAcademico(`Aún falta: ${e.faltan.join(", ")}`, 409);
    const { rows: [d] } = await db.query<{ id: string; codigo: string; numero: number }>(
      `INSERT INTO academico.diploma (persona_id, programa, numero, codigo, ruta_id, ua)
       VALUES ($1, 'cultivando', coalesce((SELECT max(numero) FROM academico.diploma WHERE persona_id = $1 AND programa = 'cultivando'), 0) + 1, $2, $3, $4)
       RETURNING id::text, codigo, numero`,
      [personaId, codigo("CUL"), r.id, e.ua],
    );
    const ua = new Map(catalogo.map((c) => [c.id, c.ua]));
    for (const id of e.usadas)
      await db.query(`INSERT INTO academico.ua_consumo (persona_id, curso_id, diploma_id, ua) VALUES ($1, $2, $3, $4)`, [personaId, id, d.id, ua.get(id) ?? 0]);
    await db.query(`UPDATE academico.ruta SET estado = 'certificada' WHERE id = $1`, [r.id]);
    return { codigo: d.codigo, numero: d.numero, nuevo: true };
  });
}

export async function diplomasDe(personaId: string) {
  return rows<{ programa: string; numero: number; codigo: string; ua: string | null; emitido_en: string }>(
    `SELECT programa, numero, codigo, ua::text, emitido_en::text FROM academico.diploma WHERE persona_id = $1 ORDER BY emitido_en`,
    [personaId],
  );
}

// ---------- Catálogo EHS ----------
export type NuevoCurso = {
  nombre: string;
  programa: "cultivando" | "miercoles";
  familia_id: string | null;
  secundarias: string[];
  formato: string;
  modalidades: string[];
  ua: number;
  justificacion_ua: string;
  inspiracion: boolean;
  objetivos: string;
  contenidos: string;
  criterio_aprobacion: string;
  fuentes: { documento: string; ubicacion: string; verificado: boolean }[];
};

/** Crea un curso en validación con ID permanente. Nunca se publica al crearlo. */
export async function crearCurso(c: NuevoCurso, por: string) {
  if (!c.nombre.trim()) throw new ErrorAcademico("Falta el nombre");
  return tx(async (db) => {
    const pref = c.familia_id ? `K-${c.familia_id}` : "K-INS";
    const { rows: [{ n }] } = await db.query<{ n: number }>(`SELECT count(*)::int + 1 AS n FROM academico.curso WHERE id LIKE $1`, [`${pref}-%`]);
    const id = `${pref}-${String(n).padStart(3, "0")}`;
    const cat = c.familia_id ? (c.familia_id.startsWith("TEC") ? "tecnica" : c.familia_id.startsWith("SOC") ? "socioemocional" : "estrategica") : null;
    await db.query(
      `INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, ua, justificacion_ua, inspiracion,
                                    objetivos, contenidos, criterio_aprobacion, fuentes, estado)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'en_validacion')`,
      [id, c.nombre.trim(), c.programa, cat, c.familia_id, c.secundarias, c.formato, c.modalidades, c.ua, c.justificacion_ua, c.inspiracion, c.objetivos, c.contenidos, c.criterio_aprobacion, JSON.stringify(c.fuentes)],
    );
    await db.query(`INSERT INTO academico.curso_version (curso_id, version, datos, por) VALUES ($1, 1, $2, $3)`, [id, c, por]);
    return { id };
  });
}

/** Publicar = validación humana. Exige objetivos, evaluación, fuentes y UA justificadas. */
export async function publicarCurso(id: string, por: string) {
  const { faltantesParaPublicar } = await import("./catalogo");
  const [c] = await rows<{ id: string; nombre: string; programa: string; familia_id: string | null; estado: string; ua: string; inspiracion: boolean; objetivos: string | null; criterio_aprobacion: string | null; fuentes: unknown[]; justificacion_ua: string | null }>(
    `SELECT id, nombre, programa, familia_id, estado, ua::text, inspiracion, objetivos, criterio_aprobacion, fuentes, justificacion_ua FROM academico.curso WHERE id = $1`,
    [id],
  );
  if (!c) throw new ErrorAcademico("El curso no existe", 404);
  const faltan = faltantesParaPublicar({ ...c, ua: Number(c.ua) });
  if (faltan.length) throw new ErrorAcademico(`No se puede publicar: falta ${faltan.join(", ")}`);
  await rows(`UPDATE academico.curso SET estado = 'publicado', actualizado_en = now() WHERE id = $1`, [id]);
  await rows(
    `INSERT INTO academico.curso_version (curso_id, version, datos, por)
     SELECT id, version, jsonb_build_object('evento', 'publicado'), $2 FROM academico.curso WHERE id = $1
     ON CONFLICT (curso_id, version) DO UPDATE SET datos = academico.curso_version.datos || jsonb_build_object('publicado_en', now())`,
    [id, por],
  );
  return { ok: true };
}
