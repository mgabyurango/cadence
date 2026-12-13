import "server-only";
import type { PoolClient } from "pg";
import { pool, rows } from "@/lib/db";
import { PUNTOS } from "@/lib/academico/motor";

/*
 * Racha semanal, liga de la semana y compi del cuidado (docs/DATOS.md §5).
 * - Un día cuenta si la persona practicó, aprendió o ganó Puntos de Confianza por algo que hizo ese día
 *   (las calificaciones que recibe de la ciudadanía no cuentan).
 * - Racha: semanas seguidas en que llegó a su meta de días (1 a 5). La semana en curso no la rompe
 *   y las semanas en pausa tampoco.
 * - Liga: meta compartida de la entidad (cuántas personas practicaron esta semana). Sin puestos ni posiciones.
 * - Compi: actividad que cuenta solo si ambos la confirman; da 25 puntos a cada uno, máximo una vez por semana.
 * Todas las consultas cortan en now(): los datos simulados del piloto pueden llegar hasta enero de 2027.
 */

const HOY = `(now() AT TIME ZONE 'America/Bogota')::date`;

/** Días (fecha de Bogotá) con actividad de una o varias personas. */
const DIAS_ACTIVOS = `
  SELECT persona_id, (en AT TIME ZONE 'America/Bogota')::date AS dia FROM core.practica_intento WHERE en <= now()
  UNION
  SELECT persona_id, (en AT TIME ZONE 'America/Bogota')::date FROM core.evento_luces
  WHERE en <= now() AND motivo NOT IN ('calificacion_recibida', 'calificacion')`;

export type SemanaRacha = { inicio: string; etiqueta: string; dias: number; cumple: boolean; pausa: boolean; actual: boolean };
export type Racha = { meta: number; pausada: boolean; semanas: number; diasSemana: number; historial: SemanaRacha[] };

export async function racha(personaId: string): Promise<Racha> {
  const [ajuste] = await rows<{ meta: number; pausada: boolean }>(
    `SELECT meta_dias AS meta, pausada_desde IS NOT NULL AS pausada FROM core.racha_ajuste WHERE persona_id = $1`,
    [personaId],
  );
  const meta = ajuste?.meta ?? 3;
  // 52 semanas hacia atrás, de la actual a la más vieja
  const semanas = await rows<{ inicio: string; etiqueta: string; dias: number; pausa: boolean; actual: boolean }>(
    `WITH s AS (
       SELECT (date_trunc('week', ${HOY}) - (n || ' weeks')::interval)::date AS inicio, n
       FROM generate_series(0, 51) n
     ), d AS (
       SELECT DISTINCT dia FROM (${DIAS_ACTIVOS}) x WHERE persona_id = $1
     ), p AS (
       SELECT desde, hasta FROM core.racha_pausa WHERE persona_id = $1
       UNION ALL
       SELECT pausada_desde, ${HOY} FROM core.racha_ajuste WHERE persona_id = $1 AND pausada_desde IS NOT NULL
     )
     SELECT to_char(s.inicio, 'YYYY-MM-DD') AS inicio,
            to_char(s.inicio, 'DD/MM') AS etiqueta,
            (SELECT count(*) FROM d WHERE d.dia >= s.inicio AND d.dia < s.inicio + 7)::int AS dias,
            EXISTS (SELECT 1 FROM p WHERE p.desde < s.inicio + 7 AND p.hasta >= s.inicio) AS pausa,
            s.n = 0 AS actual
     FROM s ORDER BY s.n`,
    [personaId],
  );
  let cuenta = 0;
  for (const s of semanas) {
    if (s.dias >= meta) cuenta++;
    else if (s.actual || s.pausa) continue;
    else break;
  }
  const historial = semanas.slice(0, 8).reverse().map((s) => ({ ...s, cumple: s.dias >= meta }));
  return { meta, pausada: ajuste?.pausada ?? false, semanas: cuenta, diasSemana: semanas[0]?.dias ?? 0, historial };
}

export async function ajustarRacha(personaId: string, cambio: { meta?: number; pausar?: boolean }) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query(`INSERT INTO core.racha_ajuste (persona_id) VALUES ($1) ON CONFLICT DO NOTHING`, [personaId]);
    if (cambio.meta !== undefined) {
      const meta = Math.min(5, Math.max(1, Math.round(cambio.meta)));
      await db.query(`UPDATE core.racha_ajuste SET meta_dias = $2, actualizado_en = now() WHERE persona_id = $1`, [personaId, meta]);
    }
    if (cambio.pausar === true) {
      await db.query(
        `UPDATE core.racha_ajuste SET pausada_desde = coalesce(pausada_desde, ${HOY}), actualizado_en = now() WHERE persona_id = $1`,
        [personaId],
      );
    } else if (cambio.pausar === false) {
      await db.query(
        `INSERT INTO core.racha_pausa (persona_id, desde, hasta)
         SELECT persona_id, pausada_desde, ${HOY} FROM core.racha_ajuste WHERE persona_id = $1 AND pausada_desde IS NOT NULL
         ON CONFLICT (persona_id, desde) DO UPDATE SET hasta = EXCLUDED.hasta`,
        [personaId],
      );
      await db.query(`UPDATE core.racha_ajuste SET pausada_desde = NULL, actualizado_en = now() WHERE persona_id = $1`, [personaId]);
    }
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}

// ---------- Liga de la semana (meta compartida de la entidad, sin ranking) ----------

export type Liga = {
  entidad: string;
  meta: number;
  personas: number;
  activas: number;
  activasPasada: number;
  yo: boolean;
  compi: boolean | null;
  simuladas: number;
};

/** Meta: que practique 1 de cada 10 personas de la entidad que atienden a la ciudadanía (mínimo 3). */
export async function liga(personaId: string, entidadId: number | null, compiId: string | null): Promise<Liga | null> {
  if (!entidadId) return null;
  const [r] = await rows<{ entidad: string; personas: number; activas: number; activas_pasada: number; yo: boolean; compi: boolean; simuladas: number }>(
    `WITH gente AS (
       SELECT DISTINCT persona_id FROM core.vinculacion WHERE entidad_id = $1 AND hasta IS NULL AND atiende_ciudadania
     ), d AS (
       SELECT persona_id, dia FROM (${DIAS_ACTIVOS}) x
       WHERE dia >= date_trunc('week', ${HOY})::date - 7 AND persona_id IN (SELECT persona_id FROM gente)
     )
     SELECT (SELECT nombre FROM core.entidad WHERE id = $1) AS entidad,
            (SELECT count(*) FROM gente)::int AS personas,
            (SELECT count(DISTINCT persona_id) FROM d WHERE dia >= date_trunc('week', ${HOY})::date)::int AS activas,
            (SELECT count(DISTINCT persona_id) FROM d WHERE dia < date_trunc('week', ${HOY})::date)::int AS activas_pasada,
            EXISTS (SELECT 1 FROM d WHERE persona_id = $2 AND dia >= date_trunc('week', ${HOY})::date) AS yo,
            EXISTS (SELECT 1 FROM d WHERE persona_id = $3 AND dia >= date_trunc('week', ${HOY})::date) AS compi,
            (SELECT count(DISTINCT d.persona_id) FROM d JOIN core.persona p ON p.id = d.persona_id
             WHERE p.correo LIKE 'sim-%@demo.confia')::int AS simuladas`,
    [entidadId, personaId, compiId],
  );
  if (!r) return null;
  return {
    entidad: r.entidad,
    personas: r.personas,
    meta: Math.max(3, Math.ceil(r.personas / 10)),
    activas: r.activas,
    activasPasada: r.activas_pasada,
    yo: r.yo,
    compi: compiId ? r.compi : null,
    simuladas: r.simuladas,
  };
}

// ---------- Compi del cuidado ----------

export const TIPOS_COMPI = {
  sesion_juntos: "Fuimos juntos a una sesión",
  almuerzo_de_casos: "Almuerzo de casos",
  caso_compartido: "Compartimos un caso",
  reto_semanal: "Reto de la semana",
} as const;
export type TipoCompi = keyof typeof TIPOS_COMPI;

export type Compi = {
  parejaId: string;
  id: string;
  nombre: string;
  canal: string | null;
  desde: string;
  actividades: {
    id: string;
    tipo: TipoCompi;
    nota: string | null;
    fecha: string;
    yoConfirme: boolean;
    compiConfirmo: boolean;
    propusoYo: boolean;
  }[];
  confirmadaEstaSemana: boolean;
};

export async function compi(personaId: string): Promise<Compi | null> {
  const [p] = await rows<{ pareja_id: string; id: string; nombre: string; canal: string | null; desde: string; soy_a: boolean }>(
    `SELECT cp.id::text AS pareja_id, o.id, o.nombre_mostrar AS nombre, v.canal,
            to_char(cp.desde, 'DD/MM/YYYY') AS desde, cp.persona_a = $1 AS soy_a
     FROM core.compi_pareja cp
     JOIN core.persona o ON o.id = CASE WHEN cp.persona_a = $1 THEN cp.persona_b ELSE cp.persona_a END
     LEFT JOIN core.vinculacion v ON v.persona_id = o.id AND v.hasta IS NULL
     WHERE (cp.persona_a = $1 OR cp.persona_b = $1) AND cp.hasta IS NULL
     ORDER BY cp.desde DESC LIMIT 1`,
    [personaId],
  );
  if (!p) return null;
  const actividades = await rows<{ id: string; tipo: TipoCompi; nota: string | null; fecha: string; a: boolean; b: boolean; propuesta_por: string | null; semana: boolean }>(
    `SELECT id::text, tipo, nota, to_char(fecha, 'DD/MM/YYYY') AS fecha, confirmado_a AS a, confirmado_b AS b, propuesta_por::text,
            ca.fecha >= date_trunc('week', ${HOY})::date AS semana
     FROM core.compi_actividad ca WHERE pareja_id = $1 AND ca.fecha <= ${HOY}
     ORDER BY ca.fecha DESC, ca.id DESC LIMIT 6`,
    [p.pareja_id],
  );
  return {
    parejaId: p.pareja_id,
    id: p.id,
    nombre: p.nombre,
    canal: p.canal,
    desde: p.desde,
    actividades: actividades.map((a) => ({
      id: a.id,
      tipo: a.tipo,
      nota: a.nota,
      fecha: a.fecha,
      yoConfirme: p.soy_a ? a.a : a.b,
      compiConfirmo: p.soy_a ? a.b : a.a,
      propusoYo: a.propuesta_por === personaId,
    })),
    confirmadaEstaSemana: actividades.some((a) => a.semana && a.a && a.b),
  };
}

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

/** Empareja con alguien de la misma entidad sin compi (primero del mismo canal). Devuelve false si no hay nadie. */
export async function buscarCompi(personaId: string): Promise<boolean> {
  return tx(async (db) => {
    const ya = await db.query(`SELECT 1 FROM core.compi_pareja WHERE (persona_a = $1 OR persona_b = $1) AND hasta IS NULL`, [personaId]);
    if (ya.rowCount) return true;
    const { rows: [otra] } = await db.query<{ id: string }>(
      `SELECT o.persona_id AS id
       FROM core.vinculacion yo
       JOIN core.vinculacion o ON o.entidad_id = yo.entidad_id AND o.hasta IS NULL AND o.atiende_ciudadania AND o.persona_id <> yo.persona_id
       WHERE yo.persona_id = $1 AND yo.hasta IS NULL
         AND NOT EXISTS (SELECT 1 FROM core.compi_pareja cp WHERE (cp.persona_a = o.persona_id OR cp.persona_b = o.persona_id) AND cp.hasta IS NULL)
         AND NOT EXISTS (SELECT 1 FROM core.credencial c WHERE c.persona_id = o.persona_id)
       ORDER BY (o.canal = yo.canal) DESC, md5(o.persona_id::text || $1::text)
       LIMIT 1`,
      [personaId],
    );
    if (!otra) return false;
    const [a, b] = [personaId, otra.id].sort();
    await db.query(`INSERT INTO core.compi_pareja (persona_a, persona_b, desde) VALUES ($1, $2, ${HOY})`, [a, b]);
    return true;
  });
}

async function premiarSiAmbos(db: PoolClient, actividadId: string) {
  const { rows: [a] } = await db.query<{ persona_a: string; persona_b: string; semana: string; ok: boolean }>(
    `SELECT cp.persona_a, cp.persona_b, to_char(ca.fecha, 'IYYY-"W"IW') AS semana, ca.confirmado_a AND ca.confirmado_b AS ok
     FROM core.compi_actividad ca JOIN core.compi_pareja cp ON cp.id = ca.pareja_id WHERE ca.id = $1`,
    [actividadId],
  );
  if (!a?.ok) return 0;
  let dados = 0;
  for (const persona of [a.persona_a, a.persona_b]) {
    // Máximo una vez por semana (referencia por semana)
    const r = await db.query(
      `INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso)
       VALUES ($1, 'learning_pal', $2, $3, $4) ON CONFLICT (persona_id, motivo, referencia) DO NOTHING`,
      [persona, PUNTOS.learning_pal, `compi:${a.semana}`, a.semana],
    );
    dados += r.rowCount ?? 0;
  }
  return dados;
}

export async function proponerActividad(personaId: string, tipo: TipoCompi, nota: string | null) {
  if (!(tipo in TIPOS_COMPI)) throw new Error("Tipo de actividad no válido");
  return tx(async (db) => {
    const { rows: [p] } = await db.query<{ id: string; soy_a: boolean }>(
      `SELECT id::text, persona_a = $1 AS soy_a FROM core.compi_pareja
       WHERE (persona_a = $1 OR persona_b = $1) AND hasta IS NULL ORDER BY desde DESC LIMIT 1`,
      [personaId],
    );
    if (!p) throw new Error("Todavía no tienes compi");
    await db.query(
      `INSERT INTO core.compi_actividad (pareja_id, tipo, confirmado_a, confirmado_b, fecha, propuesta_por, nota)
       VALUES ($1, $2, $3, $4, ${HOY}, $5, $6)`,
      [p.id, tipo, p.soy_a, !p.soy_a, personaId, nota?.trim().slice(0, 140) || null],
    );
  });
}

export async function confirmarActividad(personaId: string, actividadId: string) {
  return tx(async (db) => {
    const r = await db.query(
      `UPDATE core.compi_actividad ca
       SET confirmado_a = CASE WHEN cp.persona_a = $1 THEN true ELSE ca.confirmado_a END,
           confirmado_b = CASE WHEN cp.persona_b = $1 THEN true ELSE ca.confirmado_b END
       FROM core.compi_pareja cp
       WHERE ca.id = $2 AND cp.id = ca.pareja_id AND (cp.persona_a = $1 OR cp.persona_b = $1)`,
      [personaId, actividadId],
    );
    if (!r.rowCount) throw new Error("Esa actividad no es de tu pareja");
    return premiarSiAmbos(db, actividadId);
  });
}

// ---------- Práctica diaria ----------

/** Guarda la respuesta de un caso de la práctica y da los puntos por completarlo (una vez por caso, nunca por acertar). */
export async function registrarPractica(personaId: string, casoId: number, opcionId: number) {
  return tx(async (db) => {
    const { rows: [o] } = await db.query<{ es_mejor: boolean; puntaje: number | null }>(
      `SELECT o.es_mejor, o.puntaje FROM core.caso_opcion o JOIN core.caso c ON c.id = o.caso_id
       WHERE o.id = $1 AND o.caso_id = $2 AND c.estado = 'publicado'`,
      [opcionId, casoId],
    );
    if (!o) throw new Error("Caso u opción no válidos");
    const puntaje = o.puntaje ?? (o.es_mejor ? 3 : 0);
    await db.query(
      `INSERT INTO core.practica_intento (persona_id, caso_id, opcion_id, acierto, puntaje, contexto) VALUES ($1, $2, $3, $4, $5, 'practica')`,
      [personaId, casoId, opcionId, o.es_mejor, puntaje],
    );
    const r = await db.query(
      `INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso)
       VALUES ($1, 'caso_independiente', $2, $3, to_char(now(), 'IYYY-"W"IW')) ON CONFLICT (persona_id, motivo, referencia) DO NOTHING`,
      [personaId, PUNTOS.caso_independiente, `caso:${casoId}`],
    );
    return r.rowCount ? PUNTOS.caso_independiente : 0;
  });
}
