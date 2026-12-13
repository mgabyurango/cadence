import "server-only";
import { pool, rows } from "@/lib/db";

/** Lo que ve la ciudadanía de quien la atendió: nombre de pila, entidad y si tiene Fundamentos. Nunca el documento. */
export type Servidor = { persona_id: string; nombre: string; entidad: string; entidad_id: number; punto_id: number | null; canal: string; certificado: boolean };

const LUCES_CALIFICACION = 5; // docs/DATOS.md §5: 5 Luces, máximo 10 calificaciones al día. No depende del puntaje.
const MAX_DIA = 10;

export async function servidorPorToken(token: string): Promise<Servidor | null> {
  const [s] = await rows<Servidor>(
    `SELECT p.id AS persona_id, split_part(p.nombre_mostrar, ' ', 1) AS nombre, e.nombre AS entidad, e.id AS entidad_id,
            v.punto_id, v.canal,
            EXISTS (SELECT 1 FROM core.certificacion c WHERE c.persona_id = p.id
                    AND c.anio = extract(year FROM now() AT TIME ZONE 'America/Bogota')::int) AS certificado
     FROM core.qr_servidor q
     JOIN core.persona p ON p.id = q.persona_id
     JOIN core.vinculacion v ON v.persona_id = p.id AND v.hasta IS NULL
     JOIN core.entidad e ON e.id = v.entidad_id
     WHERE q.token = $1 AND q.activo AND p.anonimizado_en IS NULL
     ORDER BY v.desde DESC LIMIT 1`,
    [token],
  );
  return s ?? null;
}

/** Guarda la calificación y, si no pasó el tope del día, le da Puntos de Confianza a quien atendió (sin importar la nota). */
export async function guardarCalificacion(s: Servidor, c: { trato: number; resuelto: boolean | null; comentario: string | null }) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const r = await db.query<{ id: string }>(
      `INSERT INTO core.calificacion_ciudadana (persona_id, entidad_id, punto_id, canal, trato, resuelto, comentario, servidor_certificado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [s.persona_id, s.entidad_id, s.punto_id, s.canal, c.trato, c.resuelto, c.comentario, s.certificado],
    );
    const [{ n }] = (
      await db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM core.evento_luces WHERE persona_id = $1 AND motivo = 'calificacion_recibida'
         AND (en AT TIME ZONE 'America/Bogota')::date = (now() AT TIME ZONE 'America/Bogota')::date`,
        [s.persona_id],
      )
    ).rows;
    if (n < MAX_DIA) {
      await db.query(
        `INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso)
         VALUES ($1, 'calificacion_recibida', $2, $3, to_char(now(), 'IYYY-"W"IW')) ON CONFLICT DO NOTHING`,
        [s.persona_id, LUCES_CALIFICACION, `calificacion:${r.rows[0].id}`],
      );
    }
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
