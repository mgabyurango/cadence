import "server-only";
import type { PoolClient } from "pg";
import { pool, rows } from "@/lib/db";
import { actualizarRepaso, type Repaso } from "@/lib/academico/repaso";
import { ErrorAcademico } from "@/lib/academico/servidor";

/**
 * Lecciones gamificadas (especificación D-07, D-21 a D-25).
 * El puntaje de cada opción nunca viaja al navegador antes de responder: la retroalimentación
 * la calcula el servidor y cada decisión queda guardada (sin vidas ni tiempo límite).
 */

export type OpcionVista = { id: number; texto: string };
export type PasoVista =
  | { orden: number; tipo: "inicio" | "escena" | "cierre"; contenido: Record<string, unknown> }
  | {
      orden: number;
      tipo: "decision";
      contenido: Record<string, unknown>;
      caso: { id: number; canal: string | null; situacion: string; pregunta: string | null; opciones: OpcionVista[] };
    };

export type LeccionVista = {
  id: string;
  cursoId: string;
  cursoNombre: string;
  unidad: number;
  titulo: string;
  objetivo: string;
  minutos: number;
  estado: string;
  pasos: PasoVista[];
  progreso: { pasoActual: number; completada: boolean };
};

export type Retro = {
  puntaje: number;
  esGrave: boolean;
  consecuencia: string | null;
  explicacion: string;
  mejor: string | null; // texto de la mejor opción, si no fue la elegida
  referencia: string | null;
};

const HOY = `to_char((now() AT TIME ZONE 'America/Bogota')::date, 'YYYY-MM-DD')`;

/** Lecciones visibles: publicadas, o en revisión mientras EHS las valida (se muestran con aviso). */
const VISIBLE = `l.estado IN ('publicado','en_revision')`;

export async function listarLecciones(personaId: string) {
  return rows<{ id: string; curso_id: string; unidad: number; orden: number; titulo: string; minutos: number; estado: string; completada: boolean }>(
    `SELECT l.id, l.curso_id, l.unidad, l.orden, l.titulo, l.minutos, l.estado, (p.completada_en IS NOT NULL) AS completada
     FROM academico.leccion l
     LEFT JOIN academico.leccion_progreso p ON p.leccion_id = l.id AND p.persona_id = $1
     WHERE ${VISIBLE}
     ORDER BY l.curso_id, l.unidad, l.orden`,
    [personaId],
  );
}

export async function cargarLeccion(id: string, personaId: string): Promise<LeccionVista | null> {
  const [l] = await rows<{ id: string; curso_id: string; curso_nombre: string; unidad: number; titulo: string; objetivo: string; minutos: number; estado: string; paso_actual: number | null; completada: boolean }>(
    `SELECT l.id, l.curso_id, c.nombre AS curso_nombre, l.unidad, l.titulo, l.objetivo, l.minutos, l.estado,
            p.paso_actual, (p.completada_en IS NOT NULL) AS completada
     FROM academico.leccion l JOIN academico.curso c ON c.id = l.curso_id
     LEFT JOIN academico.leccion_progreso p ON p.leccion_id = l.id AND p.persona_id = $2
     WHERE l.id = $1 AND ${VISIBLE}`,
    [id, personaId],
  );
  if (!l) return null;
  const pasos = await rows<{ orden: number; tipo: PasoVista["tipo"]; contenido: Record<string, unknown>; caso: Extract<PasoVista, { tipo: "decision" }>["caso"] | null }>(
    `SELECT p.orden, p.tipo, p.contenido,
            CASE WHEN c.id IS NULL THEN NULL ELSE json_build_object(
              'id', c.id, 'canal', c.canal, 'situacion', c.situacion, 'pregunta', c.pregunta,
              'opciones', (SELECT json_agg(json_build_object('id', o.id, 'texto', o.texto) ORDER BY o.id)
                           FROM core.caso_opcion o WHERE o.caso_id = c.id)) END AS caso
     FROM academico.leccion_paso p LEFT JOIN core.caso c ON c.id = p.caso_id
     WHERE p.leccion_id = $1 ORDER BY p.orden`,
    [id],
  );
  return {
    id: l.id,
    cursoId: l.curso_id,
    cursoNombre: l.curso_nombre,
    unidad: l.unidad,
    titulo: l.titulo,
    objetivo: l.objetivo,
    minutos: l.minutos,
    estado: l.estado,
    pasos: pasos.map((p) => (p.tipo === "decision" && p.caso ? { orden: p.orden, tipo: "decision", contenido: p.contenido, caso: p.caso } : { orden: p.orden, tipo: p.tipo as "inicio" | "escena" | "cierre", contenido: p.contenido })),
    progreso: { pasoActual: l.paso_actual ?? 0, completada: l.completada },
  };
}

async function enTransaccion<T>(f: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const r = await f(db);
    await db.query("COMMIT");
    return r;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}

async function guardarAvance(db: PoolClient, personaId: string, leccionId: string, siguiente: number, completa: boolean) {
  await db.query(
    `INSERT INTO academico.leccion_progreso (persona_id, leccion_id, paso_actual, completada_en)
     VALUES ($1, $2, $3, CASE WHEN $4 THEN now() END)
     ON CONFLICT (persona_id, leccion_id) DO UPDATE
       SET paso_actual = greatest(academico.leccion_progreso.paso_actual, EXCLUDED.paso_actual),
           completada_en = coalesce(academico.leccion_progreso.completada_en, EXCLUDED.completada_en)`,
    [personaId, leccionId, siguiente, completa],
  );
}

/** Guarda una decisión, actualiza el repaso de su clave y devuelve la retroalimentación (consecuencia primero, D-23). */
export async function registrarDecision(personaId: string, leccionId: string, orden: number, opcionId: number): Promise<Retro> {
  return enTransaccion(async (db) => {
    const { rows: [o] } = await db.query<{ caso_id: number; puntaje: number | null; es_mejor: boolean; es_grave: boolean; consecuencia: string | null; explicacion: string; clave_id: string | null; referencia: string | null }>(
      `SELECT o.caso_id, o.puntaje, o.es_mejor, o.es_grave, o.consecuencia, o.explicacion, c.clave_id, c.referencia_manual AS referencia
       FROM academico.leccion_paso p
       JOIN academico.leccion l ON l.id = p.leccion_id AND ${VISIBLE}
       JOIN core.caso c ON c.id = p.caso_id
       JOIN core.caso_opcion o ON o.caso_id = c.id AND o.id = $3
       WHERE p.leccion_id = $1 AND p.orden = $2 AND p.tipo = 'decision'`,
      [leccionId, orden, opcionId],
    );
    if (!o) throw new ErrorAcademico("Esa opción no corresponde a este paso de la lección");
    const puntaje = o.puntaje ?? (o.es_mejor ? 3 : 0);

    await db.query(
      `INSERT INTO core.practica_intento (persona_id, caso_id, opcion_id, acierto, puntaje, contexto, leccion_id)
       VALUES ($1, $2, $3, $4, $5, 'leccion', $6)`,
      [personaId, o.caso_id, opcionId, puntaje === 3, puntaje, leccionId],
    );

    if (o.clave_id) {
      const { rows: [hoy] } = await db.query<{ hoy: string }>(`SELECT ${HOY} AS hoy`);
      const { rows: [p] } = await db.query<{ estado: Repaso["estado"]; intervalo_idx: number; proximo: string; prioridad: boolean; ultimo_puntaje: number }>(
        `SELECT estado, intervalo_idx, to_char(proximo, 'YYYY-MM-DD') AS proximo, prioridad, coalesce(ultimo_puntaje, 0) AS ultimo_puntaje
         FROM academico.repaso_clave WHERE persona_id = $1 AND clave_id = $2 FOR UPDATE`,
        [personaId, o.clave_id],
      );
      const previo: Repaso | null = p ? { estado: p.estado, intervaloIdx: p.intervalo_idx, proximo: p.proximo, prioridad: p.prioridad, ultimoPuntaje: p.ultimo_puntaje } : null;
      const r = actualizarRepaso(previo, puntaje, o.es_grave, "leccion", hoy.hoy);
      await db.query(
        `INSERT INTO academico.repaso_clave (persona_id, clave_id, estado, intervalo_idx, proximo, prioridad, ultimo_puntaje, actualizado_en)
         VALUES ($1, $2, $3, $4, $5, $6, $7, now())
         ON CONFLICT (persona_id, clave_id) DO UPDATE SET estado = EXCLUDED.estado, intervalo_idx = EXCLUDED.intervalo_idx,
           proximo = EXCLUDED.proximo, prioridad = EXCLUDED.prioridad, ultimo_puntaje = EXCLUDED.ultimo_puntaje, actualizado_en = now()`,
        [personaId, o.clave_id, r.estado, r.intervaloIdx, r.proximo, r.prioridad, r.ultimoPuntaje],
      );
    }

    await guardarAvance(db, personaId, leccionId, orden + 1, false);

    const { rows: [mejor] } = await db.query<{ texto: string }>(
      `SELECT texto FROM core.caso_opcion WHERE caso_id = $1 AND id <> $2
       ORDER BY coalesce(puntaje, CASE WHEN es_mejor THEN 3 ELSE 0 END) DESC, id LIMIT 1`,
      [o.caso_id, opcionId],
    );
    return {
      puntaje,
      esGrave: o.es_grave,
      consecuencia: o.consecuencia,
      explicacion: o.explicacion,
      mejor: puntaje < 3 ? (mejor?.texto ?? null) : null,
      referencia: o.referencia,
    };
  });
}

/** Avanza en los pasos que no son decisiones. El último paso marca la lección como completada. */
export async function avanzar(personaId: string, leccionId: string, orden: number): Promise<{ completada: boolean }> {
  return enTransaccion(async (db) => {
    const { rows: [p] } = await db.query<{ tipo: string; ultimo: number }>(
      `SELECT p.tipo, (SELECT max(orden) FROM academico.leccion_paso WHERE leccion_id = $1) AS ultimo
       FROM academico.leccion_paso p JOIN academico.leccion l ON l.id = p.leccion_id AND ${VISIBLE}
       WHERE p.leccion_id = $1 AND p.orden = $2`,
      [leccionId, orden],
    );
    if (!p) throw new ErrorAcademico("Ese paso no existe");
    if (p.tipo === "decision") throw new ErrorAcademico("Primero elige una opción");
    const completa = orden === p.ultimo;
    await guardarAvance(db, personaId, leccionId, orden + 1, completa);
    return { completada: completa };
  });
}
