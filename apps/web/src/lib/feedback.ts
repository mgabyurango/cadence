import "server-only";

import { postIA } from "@/lib/ai";
import { pool, rows } from "@/lib/db";

// "Lo que dicen los servidores" (tarea 1.7): los comentarios del feedback de cada sesión, agrupados en temas
// y acciones por la IA (ai-service POST /feedback-sesion/analisis). El análisis se guarda en core.analisis_feedback.

export const MIN_COMENTARIOS = 10;
const MAX_COMENTARIOS = 200; // los más recientes; suficiente para encontrar temas y acota el costo

export type Tema = { tema: string; frecuencia: number; ejemplo: string };
export type Accion = { accion: string; prioridad: "alta" | "media" | "baja"; justificacion: string };
export type ResultadoFeedback = { temas: Tema[]; acciones_sugeridas: Accion[] };

export type Analisis = {
  id: number;
  curso_id: number;
  anio: number;
  n_comentarios: number;
  n_sesiones: number;
  resultado: ResultadoFeedback;
  simulado: boolean;
  creado_en: string;
};

export type CursoFeedback = {
  curso_id: number;
  curso: string;
  ciclo: number;
  n_comentarios: number;
  n_sesiones: number;
  satisfaccion: number | null;
  simulado: boolean;
  analisis: Analisis | null; // el más reciente
};

export async function tablaAnalisisExiste(): Promise<boolean> {
  const [r] = await rows<{ ok: boolean }>("SELECT to_regclass('core.analisis_feedback') IS NOT NULL AS ok");
  return r.ok;
}

const COMENTARIOS = `
  SELECT f.sesion_id, f.en, c.texto, c.tipo,
         (p.correo LIKE 'sim-%@demo.confia' OR s.facilitador LIKE '%(simulado)') AS simulado
  FROM core.feedback_sesion f
  JOIN core.sesion s ON s.id = f.sesion_id
  LEFT JOIN core.persona p ON p.id = f.persona_id
  CROSS JOIN LATERAL (VALUES ('mejorar', f.que_mejorar), ('aplicaré', f.que_aplicare)) AS c(tipo, texto)
  WHERE s.curso_id = $1 AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = $2
    AND nullif(trim(c.texto), '') IS NOT NULL`;

/** Cursos del año con cuántos comentarios tienen y su último análisis. */
export async function cursosConFeedback(anio: number): Promise<CursoFeedback[]> {
  const conTabla = await tablaAnalisisExiste();
  return rows<CursoFeedback>(
    `SELECT c.id AS curso_id, c.nombre AS curso, c.ciclo,
            count(*) FILTER (WHERE nullif(trim(f.que_mejorar), '') IS NOT NULL)::int
              + count(*) FILTER (WHERE nullif(trim(f.que_aplicare), '') IS NOT NULL)::int AS n_comentarios,
            count(DISTINCT f.sesion_id)::int AS n_sesiones,
            round(avg(f.satisfaccion), 2)::float AS satisfaccion,
            bool_or(s.facilitador LIKE '%(simulado)') AS simulado,
            ${conTabla ? `(SELECT to_jsonb(a) FROM core.analisis_feedback a
               WHERE a.curso_id = c.id AND a.anio = $1 ORDER BY a.creado_en DESC LIMIT 1)` : "NULL::jsonb"} AS analisis
     FROM core.feedback_sesion f
     JOIN core.sesion s ON s.id = f.sesion_id
     JOIN core.curso c ON c.id = s.curso_id
     WHERE extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = $1
     GROUP BY c.id, c.nombre, c.ciclo
     ORDER BY n_comentarios DESC, c.nombre`,
    [anio],
  );
}

/** Revisa que la IA devolvió temas y acciones utilizables. Devuelve qué falta, o null. */
export function validarResultado(r: unknown): string | null {
  if (!r || typeof r !== "object") return "sin contenido";
  const x = r as Partial<ResultadoFeedback>;
  if (!Array.isArray(x.temas) || x.temas.length === 0) return "temas";
  if (x.temas.some((t) => !t?.tema || typeof t.frecuencia !== "number")) return "un tema";
  if (!Array.isArray(x.acciones_sugeridas) || x.acciones_sugeridas.length === 0) return "acciones";
  if (x.acciones_sugeridas.some((a) => !a?.accion || !["alta", "media", "baja"].includes(a.prioridad))) return "una acción";
  return null;
}

/** Pide a la IA el análisis de los comentarios de un curso en el año y lo guarda. Lanza Error legible. */
export async function analizarCurso(cursoId: number, anio: number, autorId: string | null, url?: string): Promise<Analisis> {
  if (!(await tablaAnalisisExiste())) throw new Error("Falta aplicar la migración db/008_sigep_feedback.sql en la base.");
  const [curso] = await rows<{ nombre: string }>("SELECT nombre FROM core.curso WHERE id = $1", [cursoId]);
  if (!curso) throw new Error("Ese curso no existe.");
  const todos = await rows<{ sesion_id: number; texto: string; tipo: string; simulado: boolean }>(
    `${COMENTARIOS} ORDER BY f.en DESC, f.id, c.tipo LIMIT ${MAX_COMENTARIOS}`,
    [cursoId, anio],
  );
  if (todos.length < MIN_COMENTARIOS) {
    throw new Error(`Este curso tiene ${todos.length} comentarios en ${anio}; se necesitan al menos ${MIN_COMENTARIOS} para encontrar temas.`);
  }
  // Solo el texto (sin nombres ni ids) y marcado según la pregunta que responde
  const comentarios = todos.map((c) => `[${c.tipo}] ${c.texto.trim()}`);
  const resultado = await postIA<ResultadoFeedback>("/feedback-sesion/analisis", { curso: curso.nombre, comentarios }, { url });
  const falta = validarResultado(resultado);
  if (falta) throw new Error(`La IA devolvió un análisis incompleto (${falta}). Intenta de nuevo.`);
  resultado.temas.sort((a, b) => b.frecuencia - a.frecuencia);
  const orden = { alta: 0, media: 1, baja: 2 };
  resultado.acciones_sugeridas.sort((a, b) => orden[a.prioridad] - orden[b.prioridad]);

  const { rows: [fila] } = await pool.query<Analisis>(
    `INSERT INTO core.analisis_feedback (curso_id, anio, n_comentarios, n_sesiones, resultado, simulado, creado_por)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id::int, curso_id, anio, n_comentarios, n_sesiones, resultado, simulado, creado_en`,
    [cursoId, anio, todos.length, new Set(todos.map((c) => c.sesion_id)).size, JSON.stringify(resultado),
     todos.some((c) => c.simulado), autorId],
  );
  return fila;
}
