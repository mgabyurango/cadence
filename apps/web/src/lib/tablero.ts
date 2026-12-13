import "server-only";

import { rows } from "@/lib/db";

// Consultas del tablero de control (Secretaría General y vista de entidad).
// Regla oficial: una persona se certifica con ≥ 3 sesiones válidas en el año;
// una entidad cumple cuando certifica al menos al 10 % de quienes atienden a la ciudadanía.

export const SESIONES_PARA_CERTIFICAR = 3;
export const META_ENTIDAD = 0.1;

export type Filtros = { anio: number; sector: string | null; entidadId: number | null };

/** Personas vigentes que atienden a la ciudadanía, con su entidad (respeta los filtros). Usa $1 año, $2 sector, $3 entidad. */
const PLANTA = `
  planta AS (
    SELECT DISTINCT ON (v.persona_id) v.persona_id, v.entidad_id, e.nombre AS entidad, e.sector
    FROM core.vinculacion v JOIN core.entidad e ON e.id = v.entidad_id
    WHERE v.hasta IS NULL AND v.atiende_ciudadania
      AND ($2::text IS NULL OR e.sector = $2)
      AND ($3::int IS NULL OR e.id = $3)
    ORDER BY v.persona_id, v.desde DESC),
  ses AS (
    SELECT a.persona_id, count(DISTINCT a.sesion_id)::int AS n, max(s.inicio) AS ultima
    FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
    WHERE a.valida AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = $1
    GROUP BY 1),
  cert AS (SELECT DISTINCT persona_id FROM core.certificacion WHERE anio = $1),
  base AS (
    SELECT p.*, coalesce(s.n, 0) AS n, s.ultima, (c.persona_id IS NOT NULL) AS certificado
    FROM planta p LEFT JOIN ses s USING (persona_id) LEFT JOIN cert c USING (persona_id))`;

const params = (f: Filtros) => [f.anio, f.sector, f.entidadId];

export type Resumen = {
  planta: number;
  entrenados: number;
  una: number;
  a_un_paso: number;
  certificables: number;
  certificados: number;
  listos_sin_emitir: number;
  meta: number;
  cubiertos: number;
  entidades: number;
  entidades_cumplen: number;
  recurrentes: number;
  simulado: boolean;
};

export async function resumen(f: Filtros): Promise<Resumen> {
  const [r] = await rows<Resumen>(
    `WITH ${PLANTA},
     por_entidad AS (
       SELECT entidad_id, count(*) AS planta, count(*) FILTER (WHERE certificado) AS cert
       FROM base GROUP BY 1)
     SELECT
       (SELECT count(*) FROM base)::int AS planta,
       (SELECT count(*) FROM base WHERE n > 0)::int AS entrenados,
       (SELECT count(*) FROM base WHERE n = 1)::int AS una,
       (SELECT count(*) FROM base WHERE n = 2)::int AS a_un_paso,
       (SELECT count(*) FROM base WHERE n >= ${SESIONES_PARA_CERTIFICAR})::int AS certificables,
       (SELECT count(*) FROM base WHERE certificado)::int AS certificados,
       (SELECT count(*) FROM base WHERE n >= ${SESIONES_PARA_CERTIFICAR} AND NOT certificado)::int AS listos_sin_emitir,
       (SELECT coalesce(sum(ceil(${META_ENTIDAD} * planta)), 0) FROM por_entidad)::int AS meta,
       (SELECT coalesce(sum(least(cert, ceil(${META_ENTIDAD} * planta))), 0) FROM por_entidad)::int AS cubiertos,
       (SELECT count(*) FROM por_entidad)::int AS entidades,
       (SELECT count(*) FROM por_entidad WHERE cert >= ceil(${META_ENTIDAD} * planta))::int AS entidades_cumplen,
       (SELECT count(*) FROM base b WHERE certificado AND EXISTS (
          SELECT 1 FROM core.certificacion c WHERE c.persona_id = b.persona_id AND c.anio < $1))::int AS recurrentes,
       EXISTS (SELECT 1 FROM core.vinculacion WHERE fuente = 'simulado') AS simulado`,
    params(f),
  );
  return r;
}

export type FilaEntidad = {
  entidad_id: number;
  entidad: string;
  sector: string | null;
  planta: number;
  entrenados: number;
  a_un_paso: number;
  certificados: number;
  listos_sin_emitir: number;
  meta: number;
  pct: number;
};

export async function porEntidad(f: Filtros): Promise<FilaEntidad[]> {
  return rows<FilaEntidad>(
    `WITH ${PLANTA}
     SELECT entidad_id, entidad, sector,
            count(*)::int AS planta,
            count(*) FILTER (WHERE n > 0)::int AS entrenados,
            count(*) FILTER (WHERE n = 2)::int AS a_un_paso,
            count(*) FILTER (WHERE certificado)::int AS certificados,
            count(*) FILTER (WHERE n >= ${SESIONES_PARA_CERTIFICAR} AND NOT certificado)::int AS listos_sin_emitir,
            ceil(${META_ENTIDAD} * count(*))::int AS meta,
            round(100.0 * count(*) FILTER (WHERE certificado) / count(*), 1)::float AS pct
     FROM base GROUP BY 1, 2, 3
     ORDER BY pct ASC, planta DESC`,
    params(f),
  );
}

export type Semana = { semana: string; presencial: number; virtual_sincronica: number; virtual_asincronica: number };

/** Asistencias válidas por semana y modalidad. */
export async function asistenciaSemanal(f: Filtros): Promise<Semana[]> {
  // Todas las semanas del año (con ceros) para que el eje de tiempo sea continuo.
  return rows<Semana>(
    `WITH ${PLANTA},
     datos AS (
       SELECT date_trunc('week', s.inicio AT TIME ZONE 'America/Bogota') AS semana, s.modalidad
       FROM core.asistencia a
       JOIN core.sesion s ON s.id = a.sesion_id
       JOIN planta p ON p.persona_id = a.persona_id
       WHERE a.valida AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = $1),
     semanas AS (
       SELECT generate_series((SELECT min(semana) FROM datos), (SELECT max(semana) FROM datos), interval '1 week') AS semana)
     SELECT to_char(w.semana, 'YYYY-MM-DD') AS semana,
            count(d.*) FILTER (WHERE d.modalidad = 'presencial')::int AS presencial,
            count(d.*) FILTER (WHERE d.modalidad = 'virtual_sincronica')::int AS virtual_sincronica,
            count(d.*) FILTER (WHERE d.modalidad = 'virtual_asincronica')::int AS virtual_asincronica
     FROM semanas w LEFT JOIN datos d ON d.semana = w.semana
     GROUP BY 1 ORDER BY 1`,
    params(f),
  );
}

export type PuntoAcumulado = { semana: string; certificados: number };

/** Certificados acumulados por semana del año. */
export async function certificadosAcumulados(f: Filtros): Promise<PuntoAcumulado[]> {
  return rows<PuntoAcumulado>(
    `WITH ${PLANTA},
     semanas AS (
       SELECT generate_series(date_trunc('week', make_date($1::int, 1, 7)),
                              least(date_trunc('week', now()), date_trunc('week', make_date($1::int, 12, 31))),
                              interval '1 week') AS semana)
     SELECT to_char(w.semana, 'YYYY-MM-DD') AS semana,
            (SELECT count(*) FROM core.certificacion c JOIN planta p USING (persona_id)
             WHERE c.anio = $1 AND c.fecha < w.semana + interval '1 week')::int AS certificados
     FROM semanas w ORDER BY 1`,
    params(f),
  );
}

export type FilaCurso = {
  curso_id: number;
  curso: string;
  ciclo: number | null;
  sesiones: number;
  asistentes: number;
  satisfaccion: number | null;
  utilidad: number | null;
  respuestas: number;
  recuerda: number | null;
};

/** Desempeño por temática: qué repetir y qué revisar. */
export async function porCurso(f: Filtros): Promise<FilaCurso[]> {
  return rows<FilaCurso>(
    `WITH ${PLANTA},
     s AS (SELECT * FROM core.sesion WHERE extract(year FROM inicio AT TIME ZONE 'America/Bogota') = $1)
     SELECT c.id AS curso_id, c.nombre AS curso, c.ciclo,
            count(DISTINCT s.id)::int AS sesiones,
            (SELECT count(*) FROM core.asistencia a JOIN s s2 ON s2.id = a.sesion_id JOIN planta USING (persona_id)
              WHERE a.valida AND s2.curso_id = c.id)::int AS asistentes,
            (SELECT round(avg(fb.satisfaccion), 2) FROM core.feedback_sesion fb JOIN s s2 ON s2.id = fb.sesion_id
              JOIN planta USING (persona_id) WHERE s2.curso_id = c.id)::float AS satisfaccion,
            (SELECT round(avg(fb.utilidad), 2) FROM core.feedback_sesion fb JOIN s s2 ON s2.id = fb.sesion_id
              JOIN planta USING (persona_id) WHERE s2.curso_id = c.id)::float AS utilidad,
            (SELECT count(*) FROM core.feedback_sesion fb JOIN s s2 ON s2.id = fb.sesion_id
              JOIN planta USING (persona_id) WHERE s2.curso_id = c.id)::int AS respuestas,
            (SELECT round(100.0 * avg(r.identifica_aprendizaje::int), 1) FROM core.recordacion_respuesta r
              JOIN s s2 ON s2.id = r.sesion_id JOIN planta USING (persona_id) WHERE s2.curso_id = c.id)::float AS recuerda
     FROM core.curso c LEFT JOIN s ON s.curso_id = c.id
     GROUP BY 1, 2, 3
     HAVING count(DISTINCT s.id) > 0
     ORDER BY satisfaccion DESC NULLS LAST`,
    params(f),
  );
}

export type Indicadores = {
  uso_activo_pct: number | null;
  uso_activo_mes: string | null;
  con_acceso: number;
  recordacion_pct: number | null;
  recordacion_n: number;
  qr_n: number;
  qr_bajo_cert: number | null;
  qr_bajo_sin: number | null;
  qr_nores_cert: number | null;
  qr_nores_sin: number | null;
  fb_antes: number | null;
  fb_despues: number | null;
};

/** Los 4 indicadores del reto (METRICAS.md §1). El uso activo y el QR solo existen donde hay piloto. */
export async function indicadores(f: Filtros): Promise<Indicadores> {
  const [r] = await rows<Indicadores>(
    `WITH ${PLANTA},
     acceso AS (   -- personas de entidades donde Confía ya está desplegado
       SELECT p.persona_id FROM planta p
       WHERE p.entidad_id IN (SELECT DISTINCT entidad_id FROM core.calificacion_ciudadana)),
     ultimo_mes AS (
       SELECT date_trunc('month', max(en)) AS mes FROM core.actividad
       WHERE extract(year FROM en) = $1),
     qr AS (SELECT q.* FROM core.calificacion_ciudadana q JOIN planta USING (persona_id)
            WHERE extract(year FROM q.en) = $1),
     fb AS (SELECT fb.satisfaccion, s.inicio FROM core.feedback_sesion fb JOIN core.sesion s ON s.id = fb.sesion_id
            JOIN planta USING (persona_id) WHERE extract(year FROM s.inicio) = $1)
     SELECT
       round(100.0 * (SELECT count(DISTINCT a.persona_id) FROM core.actividad a JOIN acceso USING (persona_id), ultimo_mes m
                      WHERE a.tipo <> 'login' AND date_trunc('month', a.en) = m.mes)
             / nullif((SELECT count(*) FROM acceso), 0), 1)::float AS uso_activo_pct,
       (SELECT to_char(mes, 'YYYY-MM') FROM ultimo_mes) AS uso_activo_mes,
       (SELECT count(*) FROM acceso)::int AS con_acceso,
       (SELECT round(100.0 * avg(r.identifica_aprendizaje::int), 1) FROM core.recordacion_respuesta r
          JOIN planta USING (persona_id) WHERE extract(year FROM r.en) = $1)::float AS recordacion_pct,
       (SELECT count(*) FROM core.recordacion_respuesta r JOIN planta USING (persona_id)
          WHERE extract(year FROM r.en) = $1)::int AS recordacion_n,
       (SELECT count(*) FROM qr)::int AS qr_n,
       (SELECT round(100.0 * avg((trato <= 3)::int), 1) FROM qr WHERE servidor_certificado)::float AS qr_bajo_cert,
       (SELECT round(100.0 * avg((trato <= 3)::int), 1) FROM qr WHERE NOT servidor_certificado)::float AS qr_bajo_sin,
       (SELECT round(100.0 * avg((NOT resuelto)::int), 1) FROM qr WHERE servidor_certificado)::float AS qr_nores_cert,
       (SELECT round(100.0 * avg((NOT resuelto)::int), 1) FROM qr WHERE NOT servidor_certificado)::float AS qr_nores_sin,
       (SELECT round(avg(satisfaccion), 2) FROM fb WHERE inicio < make_date($1::int, 10, 1))::float AS fb_antes,
       (SELECT round(avg(satisfaccion), 2) FROM fb WHERE inicio >= make_date($1::int, 10, 1))::float AS fb_despues`,
    params(f),
  );
  return r;
}

export type PersonaLista = {
  persona_id: string;
  nombre: string;
  entidad: string;
  entidad_id: number;
  n: number;
  certificado: boolean;
  ultima: string | null;
};

export type Estado = "a_un_paso" | "listos" | "certificados" | "una" | "sin_iniciar";

const FILTRO_ESTADO: Record<Estado, string> = {
  a_un_paso: "n = 2",
  listos: `n >= ${SESIONES_PARA_CERTIFICAR} AND NOT certificado`,
  certificados: "certificado",
  una: "n = 1",
  sin_iniciar: "n = 0",
};

/** Lista de personas para seguimiento (máx. 200). */
export async function personas(f: Filtros, estado: Estado | null, q: string | null): Promise<PersonaLista[]> {
  return rows<PersonaLista>(
    `WITH ${PLANTA}
     SELECT b.persona_id, p.nombre_mostrar AS nombre, b.entidad, b.entidad_id, b.n, b.certificado,
            to_char(b.ultima AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS ultima
     FROM base b JOIN core.persona p ON p.id = b.persona_id
     WHERE ${estado ? FILTRO_ESTADO[estado] : "true"}
       AND ($4::text IS NULL OR p.nombre_mostrar ILIKE '%' || $4 || '%')
     ORDER BY b.n DESC, b.ultima DESC NULLS LAST, p.nombre_mostrar
     LIMIT 200`,
    [...params(f), q],
  );
}

export type Sector = { sector: string };
export async function sectores(): Promise<string[]> {
  const r = await rows<Sector>(
    `SELECT DISTINCT e.sector FROM core.entidad e JOIN core.vinculacion v ON v.entidad_id = e.id
     WHERE e.sector IS NOT NULL ORDER BY 1`,
  );
  return r.map((x) => x.sector);
}

export async function anios(): Promise<number[]> {
  const r = await rows<{ anio: number }>(
    `SELECT DISTINCT extract(year FROM inicio AT TIME ZONE 'America/Bogota')::int AS anio FROM core.sesion ORDER BY 1 DESC`,
  );
  return r.length ? r.map((x) => x.anio) : [new Date().getFullYear()];
}

// ---------- Trayectoria de una persona (lo que ve ella misma y la Secretaría) ----------

export type Accion = {
  sesion_id: number;
  curso: string;
  ciclo: number | null;
  modalidad: string;
  fecha: string;
  anio: number;
  valida: boolean;
  fuente: string;
  simulada: boolean;
};
export type Certificado = { anio: number; fecha: string; codigo_verificacion: string };
export type PersonaFicha = { id: string; nombre: string; entidad: string | null; entidad_id: number | null; canal: string | null; desde: string | null };

export async function trayectoria(personaId: string) {
  const [ficha] = await rows<PersonaFicha>(
    `SELECT p.id, p.nombre_mostrar AS nombre, e.nombre AS entidad, e.id AS entidad_id, v.canal,
            to_char(p.fecha_inicio_atencion, 'YYYY-MM-DD') AS desde
     FROM core.persona p
     LEFT JOIN LATERAL (SELECT * FROM core.vinculacion v WHERE v.persona_id = p.id AND v.hasta IS NULL
                        ORDER BY v.desde DESC LIMIT 1) v ON true
     LEFT JOIN core.entidad e ON e.id = v.entidad_id
     WHERE p.id = $1`,
    [personaId],
  );
  if (!ficha) return null;
  const [acciones, certificados] = await Promise.all([
    rows<Accion>(
      `SELECT s.id AS sesion_id, c.nombre AS curso, c.ciclo, s.modalidad,
              to_char(s.inicio AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS fecha,
              extract(year FROM s.inicio AT TIME ZONE 'America/Bogota')::int AS anio, a.valida, a.fuente,
              coalesce(s.facilitador LIKE '%(simulado)', false) AS simulada
       FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id JOIN core.curso c ON c.id = s.curso_id
       WHERE a.persona_id = $1 ORDER BY s.inicio DESC`,
      [personaId],
    ),
    rows<Certificado>(
      `SELECT anio, to_char(fecha, 'YYYY-MM-DD') AS fecha, codigo_verificacion
       FROM core.certificacion WHERE persona_id = $1 ORDER BY anio DESC`,
      [personaId],
    ),
  ]);
  return { ficha, acciones, certificados };
}

// ---------- Diagnóstico por entidad ----------

export type EstadoMeta = "cumple" | "cerca" | "riesgo" | "critico";

/** Qué le falta a cada entidad para el 10 % y cómo cerrarlo. */
export function diagnosticoEntidad(e: FilaEntidad): { estado: EstadoMeta; faltan: number; accion: string } {
  const faltan = Math.max(0, e.meta - e.certificados);
  if (faltan === 0) return { estado: "cumple", faltan, accion: "Mantener: invitar a ciclo 2 y 3 para recurrencia" };
  const porEmitir = Math.min(faltan, e.listos_sin_emitir);
  const conUnaMas = Math.min(faltan - porEmitir, e.a_un_paso);
  const resto = faltan - porEmitir - conUnaMas;
  const partes = [];
  if (porEmitir) partes.push(`emitir ${porEmitir} certificado${porEmitir > 1 ? "s" : ""}`);
  if (conUnaMas) partes.push(`${conUnaMas} con 2 sesiones a 1 sesión más`);
  if (resto) partes.push(`${resto} personas nuevas en ruta`);
  const accion = partes.join(" · ").replace(/^./, (c) => c.toUpperCase());
  if (resto === 0) return { estado: "cerca", faltan, accion };
  return { estado: resto > e.meta / 2 ? "critico" : "riesgo", faltan, accion };
}

