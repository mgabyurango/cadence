import "server-only";

import { rows } from "@/lib/db";

// ¿La base tiene el sistema académico v2 (db/009 a db/012)? Si no, el tablero sigue funcionando con la regla
// anterior (sesiones) y las pantallas académicas muestran cómo instalarlo, en vez de fallar.
let instalado = false;

export async function academicoInstalado(): Promise<boolean> {
  if (instalado) return true; // una vez instalado no se vuelve a preguntar
  try {
    const [r] = await rows<{ ok: boolean }>(`SELECT to_regprocedure('academico.nivel(integer)') IS NOT NULL AS ok`);
    instalado = r.ok;
  } catch {
    return false;
  }
  return instalado;
}

/** Avance por persona en el año ($1): columnas persona_id y n (0 sin iniciar, 1 en curso, 2 a un paso, 3 cumple). */
export const NIVEL_V2 = `SELECT persona_id, n FROM academico.nivel($1::int)`;
/** Lo mismo con la regla anterior (sesiones válidas en el año), mientras la base no tenga el sistema v2. */
export const NIVEL_SESIONES = `SELECT a.persona_id, least(count(DISTINCT a.sesion_id), 3)::int AS n
  FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
  WHERE a.valida AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = $1 GROUP BY 1`;

export async function nivelSql(): Promise<string> {
  return (await academicoInstalado()) ? NIVEL_V2 : NIVEL_SESIONES;
}
