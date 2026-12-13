import "server-only";

import { academicoInstalado, nivelSql } from "@/lib/academico/instalado";
import { rows } from "@/lib/db";

// Consultas del tablero de control (Secretaría General y vista de entidad).
// Certificación v2 (docs/academico/): una persona se certifica al recibir su diploma de Fundamentos de la Confianza
// o de Cultivando Confianza; cada diploma queda en core.certificacion (db/012). El avance hacia el próximo diploma
// sale de academico.nivel(año): 0 sin iniciar, 1 en curso, 2 a un paso, 3 cumple los requisitos.
// Una entidad cumple cuando certifica al menos al 10 % de quienes atienden a la ciudadanía.

export const NIVEL_CERTIFICABLE = 3;
export const META_ENTIDAD = 0.1;

export type Filtros = { anio: number; sector: string | null; entidadId: number | null };

/** Personas vigentes que atienden a la ciudadanía, con su entidad (respeta los filtros). Usa $1 año, $2 sector, $3 entidad. */
const plantaSql = (nivel: string) => `
  planta AS (
    SELECT DISTINCT ON (v.persona_id) v.persona_id, v.entidad_id, e.nombre AS entidad, e.sector
    FROM core.vinculacion v JOIN core.entidad e ON e.id = v.entidad_id
    WHERE v.hasta IS NULL AND v.atiende_ciudadania
      AND ($2::text IS NULL OR e.sector = $2)
      AND ($3::int IS NULL OR e.id = $3)
    ORDER BY v.persona_id, v.desde DESC),
  ult AS (
    SELECT a.persona_id, max(s.inicio) AS ultima
    FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
    WHERE a.valida AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = $1
    GROUP BY 1),
  ses AS (
    SELECT coalesce(nv.persona_id, u.persona_id) AS persona_id, coalesce(nv.n, 0) AS n, u.ultima
    FROM (${nivel}) nv FULL JOIN ult u ON u.persona_id = nv.persona_id),
  cert AS (SELECT DISTINCT persona_id FROM core.certificacion WHERE anio = $1),
  base AS (
    SELECT p.*, coalesce(s.n, 0) AS n, s.ultima, (c.persona_id IS NOT NULL) AS certificado
    FROM planta p LEFT JOIN ses s USING (persona_id) LEFT JOIN cert c USING (persona_id))`;

/** CTE de la planta con su avance (v2 si la base lo tiene; si no, la regla anterior de sesiones). */
const planta = async () => plantaSql(await nivelSql());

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
    `WITH ${await planta()},
     por_entidad AS (
       SELECT entidad_id, count(*) AS planta, count(*) FILTER (WHERE certificado) AS cert
       FROM base GROUP BY 1)
     SELECT
       (SELECT count(*) FROM base)::int AS planta,
       (SELECT count(*) FROM base WHERE n > 0)::int AS entrenados,
       (SELECT count(*) FROM base WHERE n = 1)::int AS una,
       (SELECT count(*) FROM base WHERE n = 2)::int AS a_un_paso,
       (SELECT count(*) FROM base WHERE n >= ${NIVEL_CERTIFICABLE})::int AS certificables,
       (SELECT count(*) FROM base WHERE certificado)::int AS certificados,
       (SELECT count(*) FROM base WHERE n >= ${NIVEL_CERTIFICABLE} AND NOT certificado)::int AS listos_sin_emitir,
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
    `WITH ${await planta()}
     SELECT entidad_id, entidad, sector,
            count(*)::int AS planta,
            count(*) FILTER (WHERE n > 0)::int AS entrenados,
            count(*) FILTER (WHERE n = 2)::int AS a_un_paso,
            count(*) FILTER (WHERE certificado)::int AS certificados,
            count(*) FILTER (WHERE n >= ${NIVEL_CERTIFICABLE} AND NOT certificado)::int AS listos_sin_emitir,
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
    `WITH ${await planta()},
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
    `WITH ${await planta()},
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
    `WITH ${await planta()},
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
    `WITH ${await planta()},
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
  listos: `n >= ${NIVEL_CERTIFICABLE} AND NOT certificado`,
  certificados: "certificado",
  una: "n = 1",
  sin_iniciar: "n = 0",
};

/** Lista de personas para seguimiento (máx. 200). */
export async function personas(f: Filtros, estado: Estado | null, q: string | null): Promise<PersonaLista[]> {
  return rows<PersonaLista>(
    `WITH ${await planta()}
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
    `SELECT DISTINCT extract(year FROM inicio AT TIME ZONE 'America/Bogota')::int AS anio FROM core.sesion WHERE inicio <= now() ORDER BY 1 DESC`,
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

export type Avance = { n: number; pasos_fundamentos: number; ua_cultivando: number; en_cultivando: boolean };

/** Avance de una persona hacia su próximo diploma en el año (academico.nivel, db/012). */
export async function avanceDiploma(personaId: string, anio: number): Promise<Avance | null> {
  if (!(await academicoInstalado())) return null;
  const [a] = await rows<Avance>(
    `SELECT coalesce(nv.n, 0) AS n, coalesce(nv.pasos_fundamentos, 0) AS pasos_fundamentos,
            coalesce(nv.ua_cultivando, 0)::float AS ua_cultivando,
            EXISTS (SELECT 1 FROM academico.diploma d WHERE d.persona_id = $1 AND d.programa = 'fundamentos'
                    AND d.emitido_en < make_timestamptz($2::int, 1, 1, 0, 0, 0, 'America/Bogota')) AS en_cultivando
     FROM (SELECT 1) x LEFT JOIN academico.nivel($2::int) nv ON nv.persona_id = $1`,
    [personaId, anio],
  );
  return a;
}

export { diagnosticoEntidad, type EstadoMeta } from "@/lib/diagnostico";

export type MetaReto = {
  orden: number;
  indicador: string;
  nombre: string;
  unidad: string;
  sentido: "subir" | "bajar";
  valor: number | null;
  linea_base: number | null;
  meta: number | null;
  cumple: boolean | null;
  cambio_pct: number | null;
  n: number | null;
  periodo: string;
  fuente_valor: "real" | "simulado" | "sin datos";
  fuente_base: string;
  nota: string;
};

/** Meta vs. real de los indicadores del reto (analytics.indicadores, db/007). null si falta la migración. */
export async function metasReto(anio: number): Promise<MetaReto[] | null> {
  const [{ ok }] = await rows<{ ok: boolean }>("SELECT to_regprocedure('analytics.indicadores(integer)') IS NOT NULL AS ok");
  if (!ok) return null;
  return rows<MetaReto>(
    `SELECT orden, indicador, nombre, unidad, sentido, valor::float, linea_base::float, meta::float, cumple,
            cambio_pct::float, n, periodo, fuente_valor, fuente_base, nota
     FROM analytics.indicadores($1) ORDER BY orden`,
    [anio],
  );
}

export type FilaPilotoControl = { mes: number; grupo: "piloto" | "control"; n: number; bajo: number; nores: number };
export type PilotoControl = { arranque: string | null; filas: FilaPilotoControl[] };

/**
 * Encuestas ciudadanas reales por mes, separando entidades con Confía desplegado (piloto: tienen QR) del resto
 * (control). `arranque` = primera calificación del QR. Base del gráfico piloto vs. control (METRICAS §3.1).
 */
export async function pilotoVsControl(anio: number): Promise<PilotoControl> {
  const [{ arranque }] = await rows<{ arranque: string | null }>(
    "SELECT to_char(min(en) AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS arranque FROM core.calificacion_ciudadana",
  );
  const filas = await rows<FilaPilotoControl>(
    `WITH piloto AS (SELECT DISTINCT entidad_id FROM core.calificacion_ciudadana)
     SELECT extract(month FROM r.fecha)::int - 1 AS mes,
            CASE WHEN a.entidad_id IN (SELECT entidad_id FROM piloto) THEN 'piloto' ELSE 'control' END AS grupo,
            count(*)::int AS n,
            count(*) FILTER (WHERE r.trato <= 3)::int AS bajo,
            count(*) FILTER (WHERE NOT r.resuelto)::int AS nores
     FROM staging.encuesta_canal_respuesta r
     JOIN core.entidad_alias a ON a.alias = r.entidad_nombre
     JOIN core.entidad e ON e.id = a.entidad_id AND e.activa
     WHERE extract(year FROM r.fecha) = $1
     GROUP BY 1, 2 ORDER BY 1, 2`,
    [anio],
  );
  return { arranque, filas };
}

export type CanalCiudadania = { canal: string; n: number; trato: number | null; bajo: number; nores: number; d_trato: number | null; d_bajo: number; d_nores: number };
export type CiudadaniaEntidad = { canales: CanalCiudadania[]; razones: { razon: string; n: number }[]; desde: string | null; hasta: string | null };

/** Encuestas ciudadanas REALES de una entidad por canal, frente al promedio del Distrito, y razones de "no resuelto". */
export async function ciudadaniaEntidad(entidadId: number): Promise<CiudadaniaEntidad> {
  const [canales, razones, [rango]] = await Promise.all([
    rows<CanalCiudadania>(
      `WITH r AS (
         SELECT r.*, a.entidad_id FROM staging.encuesta_canal_respuesta r
         JOIN core.entidad_alias a ON a.alias = r.entidad_nombre)
       SELECT e.canal, e.n, e.trato, e.bajo, e.nores, d.trato AS d_trato, d.bajo AS d_bajo, d.nores AS d_nores
       FROM (SELECT canal, count(*)::int AS n, round(avg(trato), 2)::float AS trato,
                    round(100.0 * avg((trato <= 3)::int), 1)::float AS bajo,
                    round(100.0 * avg((NOT resuelto)::int), 1)::float AS nores
             FROM r WHERE entidad_id = $1 GROUP BY canal) e
       JOIN (SELECT canal, round(avg(trato), 2)::float AS trato,
                    round(100.0 * avg((trato <= 3)::int), 1)::float AS bajo,
                    round(100.0 * avg((NOT resuelto)::int), 1)::float AS nores
             FROM r GROUP BY canal) d USING (canal)
       ORDER BY e.n DESC`,
      [entidadId],
    ),
    rows<{ razon: string; n: number }>(
      `SELECT trim(r.razon_no_resuelto) AS razon, count(*)::int AS n
       FROM staging.encuesta_canal_respuesta r JOIN core.entidad_alias a ON a.alias = r.entidad_nombre
       WHERE a.entidad_id = $1 AND nullif(trim(r.razon_no_resuelto), '') IS NOT NULL
       GROUP BY 1 ORDER BY 2 DESC`,
      [entidadId],
    ),
    rows<{ desde: string | null; hasta: string | null }>(
      `SELECT to_char(min(fecha), 'YYYY-MM-DD') AS desde, to_char(max(fecha), 'YYYY-MM-DD') AS hasta
       FROM staging.encuesta_canal_respuesta r JOIN core.entidad_alias a ON a.alias = r.entidad_nombre WHERE a.entidad_id = $1`,
      [entidadId],
    ),
  ]);
  return { canales, razones, desde: rango?.desde ?? null, hasta: rango?.hasta ?? null };
}

export type Tendencias = Record<string, { mes: number; valor: number; n: number }[]>;

/** Evolución mensual de cada indicador del reto en el año (mismas definiciones que db/007_indicadores.sql). */
export async function tendenciaMetas(anio: number): Promise<Tendencias> {
  const filas = await rows<{ indicador: string; mes: number; valor: number; n: number }>(
    `WITH piloto AS (SELECT DISTINCT entidad_id FROM core.calificacion_ciudadana),
     planta AS (
       SELECT DISTINCT ON (v.persona_id) v.persona_id, v.entidad_id FROM core.vinculacion v
       WHERE v.hasta IS NULL AND v.atiende_ciudadania ORDER BY v.persona_id, v.desde DESC),
     acceso AS (SELECT persona_id FROM planta WHERE entidad_id IN (SELECT entidad_id FROM piloto)),
     qr AS (
       SELECT extract(month FROM en AT TIME ZONE 'America/Bogota')::int - 1 AS mes, trato, resuelto
       FROM core.calificacion_ciudadana
       WHERE servidor_certificado AND trato IS NOT NULL AND extract(year FROM en AT TIME ZONE 'America/Bogota') = $1)
     SELECT 'uso_activo' AS indicador, extract(month FROM a.en AT TIME ZONE 'America/Bogota')::int - 1 AS mes,
            round(100.0 * count(DISTINCT a.persona_id) / nullif((SELECT count(*) FROM acceso), 0), 1)::float AS valor,
            (SELECT count(*) FROM acceso)::int AS n
     FROM core.actividad a JOIN acceso USING (persona_id)
     WHERE a.tipo <> 'login' AND extract(year FROM a.en AT TIME ZONE 'America/Bogota') = $1 GROUP BY 2
     UNION ALL
     SELECT 'recordacion', extract(month FROM en AT TIME ZONE 'America/Bogota')::int - 1,
            round(100.0 * avg(identifica_aprendizaje::int), 1)::float, count(*)::int
     FROM core.recordacion_respuesta
     WHERE identifica_aprendizaje IS NOT NULL AND extract(year FROM en AT TIME ZONE 'America/Bogota') = $1 GROUP BY 2
     UNION ALL SELECT 'satisfaccion', mes, round(avg(trato), 2)::float, count(*)::int FROM qr GROUP BY 2
     UNION ALL SELECT 'trato_bajo', mes, round(100.0 * avg((trato <= 3)::int), 1)::float, count(*)::int FROM qr GROUP BY 2
     UNION ALL SELECT 'no_resuelto', mes, round(100.0 * avg((NOT resuelto)::int), 1)::float, count(*)::int FROM qr GROUP BY 2
     UNION ALL
     SELECT 'casos_publicados', m.mes, count(c.id)::float, count(c.id)::int
     FROM generate_series(0, 11) AS m(mes)
     LEFT JOIN core.caso c ON c.estado = 'publicado' AND (c.autor_id IS NOT NULL OR c.origen = 'lucero_chat')
       AND extract(year FROM c.creado_en AT TIME ZONE 'America/Bogota') = $1
       AND extract(month FROM c.creado_en AT TIME ZONE 'America/Bogota')::int - 1 <= m.mes
     WHERE m.mes <= (SELECT extract(month FROM now() AT TIME ZONE 'America/Bogota')::int - 1)
        OR $1 < extract(year FROM now())
     GROUP BY m.mes
     ORDER BY 1, 2`,
    [anio],
  );
  const t: Tendencias = {};
  for (const f of filas) (t[f.indicador] ??= []).push({ mes: f.mes, valor: f.valor, n: f.n });
  return t;
}
