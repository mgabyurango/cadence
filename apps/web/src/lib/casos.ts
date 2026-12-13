import { pool, rows } from "@/lib/db";
import type { CasoGenerado } from "@/lib/lucero";

// Tabla oficial v2 (motor.ts PUNTOS.caso_comunitario_publicado): 100, no 150 (D-38).
export const LUCES_CASO_PUBLICADO = 100;

/** Guarda un caso creado con Lucero en estado en_revision. Devuelve su id. */
export async function guardarCasoDeLucero(autorId: string, caso: CasoGenerado): Promise<number> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const {
      rows: [{ id }],
    } = await db.query<{ id: number }>(
      `INSERT INTO core.caso (autor_id, origen, entidad_id, canal, poblacion, eje, titulo, situacion,
                              referencia_manual, datos_personales_detectados, estado)
       VALUES ($1, 'lucero_chat',
               (SELECT entidad_id FROM core.vinculacion WHERE persona_id = $1 AND hasta IS NULL ORDER BY desde DESC LIMIT 1),
               $2, $3, $4, $5, $6, $7, $8, 'en_revision')
       RETURNING id`,
      [autorId, caso.canal, caso.poblacion, caso.eje, caso.titulo, caso.situacion, caso.referencia_manual, caso.datos_personales_detectados],
    );
    for (const o of caso.opciones) {
      await db.query(
        `INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, explicacion) VALUES ($1, $2, $3, $4)`,
        [id, o.texto, o.es_mejor, o.explicacion],
      );
    }
    // Solo habilidades del catálogo; las que el modelo invente se ignoran.
    await db.query(
      `INSERT INTO core.caso_habilidad (caso_id, habilidad_id)
       SELECT $1, h.id FROM core.habilidad h WHERE h.nombre = ANY($2::text[])
       ON CONFLICT DO NOTHING`,
      [id, caso.habilidades],
    );
    await db.query("COMMIT");
    return id;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}

export type CasoEnRevision = {
  id: number;
  titulo: string;
  situacion: string;
  canal: string | null;
  poblacion: string | null;
  eje: string | null;
  referencia_manual: string | null;
  datos_personales_detectados: boolean;
  autor: string | null;
  origen: string;
  entidad: string | null;
  creado_en: string;
  habilidades: string[];
  opciones: { id: number; texto: string; es_mejor: boolean; explicacion: string }[];
};

export function listarCasos(estado: string) {
  return rows<CasoEnRevision>(
    `SELECT c.id, c.titulo, c.situacion, c.canal, c.poblacion, c.eje, c.referencia_manual,
            c.datos_personales_detectados, p.nombre_mostrar AS autor, c.origen,
            (SELECT nombre FROM core.entidad WHERE id = c.entidad_id) AS entidad, c.creado_en,
            coalesce((SELECT array_agg(h.nombre ORDER BY h.nombre) FROM core.caso_habilidad ch
                      JOIN core.habilidad h ON h.id = ch.habilidad_id WHERE ch.caso_id = c.id), '{}') AS habilidades,
            (SELECT json_agg(json_build_object('id', o.id, 'texto', o.texto, 'es_mejor', o.es_mejor,
                                               'explicacion', o.explicacion) ORDER BY o.id)
             FROM core.caso_opcion o WHERE o.caso_id = c.id) AS opciones
     FROM core.caso c LEFT JOIN core.persona p ON p.id = c.autor_id
     WHERE c.estado = $1
     ORDER BY c.creado_en`,
    [estado],
  );
}

export type ResultadoRevision =
  | { ok: true; estado: "publicado" | "rechazado"; luces_otorgadas: number }
  | { ok: false; error: string; status: number };

/**
 * Publica o rechaza un caso en revisión. Al publicar, el autor gana Puntos de Confianza una sola vez
 * (core.evento_luces tiene UNIQUE (persona_id, motivo, referencia)).
 */
export async function revisarCaso(
  casoId: number,
  decision: "publicar" | "rechazar",
  revisorId: string,
  opts: { motivo?: string; confirmaSinDatosPersonales?: boolean } = {},
): Promise<ResultadoRevision> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const {
      rows: [caso],
    } = await db.query<{ estado: string; autor_id: string | null; datos_personales_detectados: boolean }>(
      `SELECT estado, autor_id, datos_personales_detectados FROM core.caso WHERE id = $1 FOR UPDATE`,
      [casoId],
    );
    if (!caso) return await fallar(db, "caso no encontrado", 404);
    if (caso.estado !== "en_revision") return await fallar(db, `el caso ya está ${caso.estado}`, 409);
    if (decision === "publicar" && caso.datos_personales_detectados && !opts.confirmaSinDatosPersonales) {
      return await fallar(
        db,
        "Lucero detectó datos personales en el relato original. Revisa que el caso no los tenga y confirma con confirma_sin_datos_personales = true",
        422,
      );
    }

    const estado = decision === "publicar" ? "publicado" : "rechazado";
    await db.query(
      `UPDATE core.caso SET estado = $2, revisado_por = $3, revisado_en = now(), motivo_rechazo = $4 WHERE id = $1`,
      [casoId, estado, revisorId, decision === "rechazar" ? (opts.motivo ?? null) : null],
    );

    let luces = 0;
    if (estado === "publicado" && caso.autor_id) {
      const res = await db.query(
        `INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso)
         VALUES ($1, 'caso_publicado', $2, $3, to_char(now(), 'IYYY-"W"IW'))
         ON CONFLICT (persona_id, motivo, referencia) DO NOTHING`,
        [caso.autor_id, LUCES_CASO_PUBLICADO, `caso:${casoId}`],
      );
      luces = res.rowCount ? LUCES_CASO_PUBLICADO : 0;
    }
    await db.query("COMMIT");
    return { ok: true, estado, luces_otorgadas: luces };
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}

async function fallar(db: { query: (sql: string) => Promise<unknown> }, error: string, status: number) {
  await db.query("ROLLBACK");
  return { ok: false as const, error, status };
}

/** Registra uso de la plataforma (indicador de uso activo). */
export function registrarActividad(personaId: string, tipo: string, canal = "pwa") {
  return rows(`INSERT INTO core.actividad (persona_id, tipo, canal) VALUES ($1, $2, $3)`, [personaId, tipo, canal]);
}

/** Casos que esperan revisión (aviso para la Secretaría). */
export async function contarCasosPendientes(): Promise<number> {
  const [r] = await rows<{ n: number }>(`SELECT count(*)::int AS n FROM core.caso WHERE estado = 'en_revision'`);
  return r.n;
}

export type MiCaso = { id: number; titulo: string; estado: string; creado_en: string; motivo_rechazo: string | null };

/** Casos que una persona ha creado con Lucero, del más reciente al más antiguo. */
export function casosDe(personaId: string) {
  return rows<MiCaso>(
    `SELECT id, titulo, estado, creado_en, motivo_rechazo FROM core.caso
     WHERE autor_id = $1 ORDER BY creado_en DESC LIMIT 20`,
    [personaId],
  );
}
