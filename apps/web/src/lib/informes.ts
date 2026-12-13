import "server-only";

import { AI_URL } from "@/lib/ai";
import { pool, rows } from "@/lib/db";
import { diagnosticoEntidad } from "@/lib/diagnostico";
import { porEntidad } from "@/lib/tablero";

// Informe motivacional por entidad: la plataforma calcula los hechos, la IA los convierte en lectura humana,
// la Secretaría revisa y envía a los enlaces de la entidad.

export type InformeContenido = {
  asunto: string;
  titular: string;
  saludo: string;
  dato_destacado: { cifra: string; texto: string };
  logros: { titulo: string; detalle: string }[];
  oportunidades: { titulo: string; detalle: string; accion: string }[];
  proximo_paso: string;
  cierre: string;
  texto_whatsapp: string;
};

export type Informe = {
  id: number;
  entidad_id: number;
  entidad: string;
  anio: number;
  contenido: InformeContenido;
  metricas: Record<string, unknown>;
  simulado: boolean;
  creado_en: string;
  enviado_en: string | null;
  destinatarios: string[] | null;
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Hechos de la entidad que verá la IA (todo calculado aquí, nada inventado). */
export async function hechosEntidad(entidadId: number, anio: number) {
  const todas = await porEntidad({ anio, sector: null, entidadId: null });
  const e = todas.find((x) => x.entidad_id === entidadId);
  if (!e) return null;
  const d = diagnosticoEntidad(e);
  const ordenadas = [...todas].sort((a, b) => b.pct - a.pct);
  const totalPlanta = todas.reduce((s, x) => s + x.planta, 0);
  const totalCert = todas.reduce((s, x) => s + x.certificados, 0);
  const p = [anio, entidadId];

  const planta = `SELECT persona_id FROM core.vinculacion WHERE hasta IS NULL AND atiende_ciudadania AND entidad_id = $2`;
  const [ritmo, temas, modalidades, extra, qr, lineaBase, casos, sim] = await Promise.all([
    rows<{ asis_30: number; asis_prev_30: number; cert_30: number; una: number; recurrentes: number }>(
      `SELECT
         (SELECT count(*) FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
           WHERE a.valida AND a.persona_id IN (${planta}) AND s.inicio > now() - interval '30 days' AND extract(year FROM s.inicio) = $1)::int AS asis_30,
         (SELECT count(*) FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
           WHERE a.valida AND a.persona_id IN (${planta}) AND s.inicio BETWEEN now() - interval '60 days' AND now() - interval '30 days'
             AND extract(year FROM s.inicio) = $1)::int AS asis_prev_30,
         (SELECT count(*) FROM core.certificacion c WHERE c.anio = $1 AND c.persona_id IN (${planta}) AND c.fecha > current_date - 30)::int AS cert_30,
         (SELECT count(*) FROM (SELECT a.persona_id FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
            WHERE a.valida AND a.persona_id IN (${planta}) AND extract(year FROM s.inicio) = $1 GROUP BY 1 HAVING count(*) = 1) x)::int AS una,
         (SELECT count(*) FROM core.certificacion c WHERE c.anio = $1 AND c.persona_id IN (${planta})
            AND EXISTS (SELECT 1 FROM core.certificacion c2 WHERE c2.persona_id = c.persona_id AND c2.anio < $1))::int AS recurrentes`,
      p,
    ),
    rows<{ curso: string; asistencias: number; satisfaccion: number | null; respuestas: number }>(
      `SELECT c.nombre AS curso, count(DISTINCT (a.sesion_id, a.persona_id))::int AS asistencias,
              round(avg(f.satisfaccion), 2)::float AS satisfaccion, count(f.id)::int AS respuestas
       FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id JOIN core.curso c ON c.id = s.curso_id
       LEFT JOIN core.feedback_sesion f ON f.sesion_id = a.sesion_id AND f.persona_id = a.persona_id
       WHERE a.valida AND a.persona_id IN (${planta}) AND extract(year FROM s.inicio) = $1
       GROUP BY 1 ORDER BY 2 DESC`,
      p,
    ),
    rows<{ modalidad: string; n: number }>(
      `SELECT s.modalidad, count(*)::int AS n FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
       WHERE a.valida AND a.persona_id IN (${planta}) AND extract(year FROM s.inicio) = $1 GROUP BY 1 ORDER BY 2 DESC`,
      p,
    ),
    rows<{ recordacion_pct: number | null; recordacion_n: number; activos: number; con_acceso: number }>(
      `SELECT (SELECT round(100.0 * avg(identifica_aprendizaje::int), 1) FROM core.recordacion_respuesta
                WHERE persona_id IN (${planta}) AND extract(year FROM en) = $1)::float AS recordacion_pct,
              (SELECT count(*) FROM core.recordacion_respuesta WHERE persona_id IN (${planta}) AND extract(year FROM en) = $1)::int AS recordacion_n,
              (SELECT count(DISTINCT persona_id) FROM core.actividad WHERE persona_id IN (${planta}) AND tipo <> 'login'
                AND date_trunc('month', en) = (SELECT date_trunc('month', max(en)) FROM core.actividad))::int AS activos,
              (CASE WHEN EXISTS (SELECT 1 FROM core.calificacion_ciudadana WHERE entidad_id = $2)
                    THEN (SELECT count(*) FROM (${planta}) x) ELSE 0 END)::int AS con_acceso`,
      p,
    ),
    rows<{ mes: string; n: number; bajo: number; nores: number; bajo_cert: number | null; bajo_sin: number | null; n_cert: number }>(
      `SELECT to_char(date_trunc('month', en), 'YYYY-MM') AS mes, count(*)::int AS n,
              round(100.0 * avg((trato <= 3)::int), 1)::float AS bajo,
              round(100.0 * avg((NOT resuelto)::int), 1)::float AS nores,
              round(100.0 * avg((trato <= 3)::int) FILTER (WHERE servidor_certificado), 1)::float AS bajo_cert,
              round(100.0 * avg((trato <= 3)::int) FILTER (WHERE NOT servidor_certificado), 1)::float AS bajo_sin,
              count(*) FILTER (WHERE servidor_certificado)::int AS n_cert
       FROM core.calificacion_ciudadana WHERE entidad_id = $2 AND extract(year FROM en) = $1
       GROUP BY 1 HAVING count(*) >= 5 ORDER BY 1`,
      p,
    ),
    rows<{ canal: string; respuestas: number; pct_no_resuelto: number; distrito_pct_no_resuelto: number }>(
      `WITH d AS (SELECT canal, 100.0 * avg((NOT resuelto)::int) AS pct FROM staging.encuesta_canal_respuesta GROUP BY 1)
       SELECT b.canal, b.respuestas::int, b.pct_no_resuelto::float, round(d.pct, 1)::float AS distrito_pct_no_resuelto
       FROM analytics.v_linea_base_entidad b JOIN d USING (canal)
       WHERE b.entidad_id = $1 AND b.respuestas >= 30`,
      [entidadId],
    ),
    rows<{ publicados: number }>(
      `SELECT count(*)::int AS publicados FROM core.caso WHERE entidad_id = $1 AND origen = 'lucero_chat' AND estado = 'publicado'`,
      [entidadId],
    ),
    rows<{ s: boolean }>(`SELECT EXISTS (SELECT 1 FROM core.vinculacion WHERE entidad_id = $1 AND fuente = 'simulado') AS s`, [entidadId]),
  ]);

  const rt = ritmo[0];
  const totalMod = modalidades.reduce((s, m) => s + m.n, 0);
  const mejorTema = temas.filter((t) => t.respuestas >= 5).sort((a, b) => (b.satisfaccion ?? 0) - (a.satisfaccion ?? 0))[0];
  const x = extra[0];
  const nombreModalidad: Record<string, string> = {
    presencial: "presencial",
    virtual_sincronica: "virtual en vivo (Teams)",
    virtual_asincronica: "virtual a su ritmo (Moodle)",
  };

  const hechos = {
    datos_simulados: sim[0]?.s ?? false,
    sector: e.sector,
    personas_que_atienden: e.planta,
    entrenadas_con_al_menos_una_sesion: e.entrenados,
    pct_entrenadas: r1((100 * e.entrenados) / Math.max(1, e.planta)),
    certificadas: e.certificados,
    meta_10_por_ciento: e.meta,
    pct_certificado: e.pct,
    cumple_meta: d.estado === "cumple",
    faltan_para_meta: d.faltan,
    estado: { cumple: "cumple la meta", cerca: "se cierra con una sesión más", riesgo: "en riesgo", critico: "lejos de la meta" }[d.estado],
    accion_sugerida_por_la_plataforma: d.accion,
    a_un_paso_con_2_sesiones: e.a_un_paso,
    listas_sin_certificado_emitido: e.listos_sin_emitir,
    fueron_a_una_sola_sesion: rt.una,
    certificadas_que_repiten_de_anios_anteriores: rt.recurrentes,
    puesto_en_avance: ordenadas.findIndex((o) => o.entidad_id === entidadId) + 1,
    total_entidades: todas.length,
    promedio_distrito_pct_certificado: r1((100 * totalCert) / Math.max(1, totalPlanta)),
    ultimos_30_dias: { asistencias: rt.asis_30, asistencias_30_dias_anteriores: rt.asis_prev_30, nuevas_certificaciones: rt.cert_30 },
    tematica_mas_asistida: temas[0] ? { nombre: temas[0].curso, asistencias: temas[0].asistencias } : null,
    tematica_mejor_calificada: mejorTema ? { nombre: mejorTema.curso, satisfaccion_1a5: mejorTema.satisfaccion, respuestas: mejorTema.respuestas } : null,
    modalidades_pct: Object.fromEntries(modalidades.map((m) => [nombreModalidad[m.modalidad] ?? m.modalidad, r1((100 * m.n) / Math.max(1, totalMod))])),
    recuerdan_lo_aprendido_a_3_meses_pct: x.recordacion_n >= 10 ? x.recordacion_pct : null,
    uso_activo_ultimo_mes_pct: x.con_acceso > 0 ? r1((100 * x.activos) / x.con_acceso) : null,
    calificacion_ciudadana_qr_por_mes: qr.length
      ? qr.map((q) => ({ mes: q.mes, calificaciones: q.n, pct_trato_1a3: q.bajo, pct_no_resuelto: q.nores, calificaciones_a_certificados: q.n_cert, pct_trato_1a3_con_certificado: q.bajo_cert, calificaciones_a_no_certificados: q.n - q.n_cert, pct_trato_1a3_sin_certificado: q.bajo_sin }))
      : null,
    encuestas_ciudadanas_reales_sep_dic: lineaBase.length ? lineaBase : null,
    casos_reales_compartidos_con_lucero_y_publicados: casos[0]?.publicados ?? 0,
  };
  return { entidad: e.entidad, hechos };
}

/** Pide la redacción al ai-service. Los errores salen con un mensaje que explica qué hacer. */
export async function redactar(entidad: string, anio: number, hechos: Record<string, unknown>, url = AI_URL): Promise<InformeContenido> {
  let res: Response;
  try {
    res = await fetch(`${url}/entidad/informe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entidad, anio, metricas: hechos }),
      signal: AbortSignal.timeout(180_000),
    });
  } catch (e) {
    const tiempo = e instanceof Error && e.name === "TimeoutError";
    throw new Error(tiempo ? "La IA tardó demasiado. Intenta de nuevo." : `No hay conexión con el servicio de IA en ${url}. ¿Está corriendo?`);
  }
  if (res.status === 404) throw new Error("El servicio de IA no tiene /entidad/informe: reinícialo para que cargue el código nuevo.");
  if (!res.ok) throw new Error(`El servicio de IA respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const c = (await res.json()) as InformeContenido;
  const falta = validarContenido(c);
  if (falta) throw new Error(`La IA devolvió un informe incompleto (${falta}). Intenta de nuevo.`);
  return c;
}

/** Revisa que el informe tenga todo lo que la pantalla y el correo necesitan. Devuelve qué falta, o null. */
export function validarContenido(c: unknown): string | null {
  if (!c || typeof c !== "object") return "sin contenido";
  const x = c as Partial<InformeContenido>;
  for (const k of ["asunto", "titular", "saludo", "proximo_paso", "cierre", "texto_whatsapp"] as const) {
    if (typeof x[k] !== "string" || !x[k]!.trim()) return k;
  }
  if (!x.dato_destacado?.cifra || !x.dato_destacado?.texto) return "dato_destacado";
  if (!Array.isArray(x.logros) || x.logros.length === 0) return "logros";
  if (!Array.isArray(x.oportunidades) || x.oportunidades.length === 0) return "oportunidades";
  if (x.oportunidades.some((o) => !o?.accion)) return "acción de una oportunidad";
  return null;
}

/** Genera (IA) y guarda un informe. Lanza Error con mensaje legible si algo falla. */
export async function generarInforme(entidadId: number, anio: number, autorId: string): Promise<Informe> {
  if (!(await tablaInformesExiste())) throw new Error("Falta aplicar la migración db/006_informes.sql en la base.");
  const h = await hechosEntidad(entidadId, anio);
  if (!h) throw new Error("La entidad no tiene nómina de atención cargada.");
  const contenido = await redactar(h.entidad, anio, h.hechos);
  const [fila] = await rows<{ id: number }>(
    `INSERT INTO core.informe_entidad (entidad_id, anio, contenido, metricas, simulado, creado_por)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [entidadId, anio, contenido, h.hechos, h.hechos.datos_simulados, autorId],
  );
  return (await obtenerInforme(fila.id))!;
}

const SELECT_INFORME = `
  SELECT i.id, i.entidad_id, e.nombre AS entidad, i.anio, i.contenido, i.metricas, i.simulado,
         i.creado_en::text, i.enviado_en::text, i.destinatarios
  FROM core.informe_entidad i JOIN core.entidad e ON e.id = i.entidad_id`;

export async function obtenerInforme(id: number) {
  const [i] = await rows<Informe>(`${SELECT_INFORME} WHERE i.id = $1`, [id]);
  return i ?? null;
}

/** Falta la migración db/006_informes.sql en esta base. */
export async function tablaInformesExiste() {
  const [r] = await rows<{ ok: boolean }>(`SELECT to_regclass('core.informe_entidad') IS NOT NULL AS ok`);
  return r.ok;
}

/** Último informe de cada entidad (o de las indicadas). */
export async function ultimosInformes(entidadIds?: number[]) {
  if (!(await tablaInformesExiste())) return [];
  return rows<Informe>(
    `SELECT * FROM (${SELECT_INFORME}) x
     WHERE id IN (SELECT DISTINCT ON (entidad_id) id FROM core.informe_entidad ORDER BY entidad_id, creado_en DESC)
       AND ($1::int[] IS NULL OR entidad_id = ANY($1))
     ORDER BY creado_en DESC`,
    [entidadIds ?? null],
  );
}

/** Correos de los enlaces de la entidad (rol enlace_entidad con correo). */
export async function destinatariosDe(entidadId: number) {
  const r = await rows<{ nombre: string; correo: string }>(
    `SELECT DISTINCT p.nombre_mostrar AS nombre, p.correo
     FROM core.rol_usuario r JOIN core.persona p ON p.id = r.persona_id
     WHERE r.rol = 'enlace_entidad' AND r.entidad_id = $1 AND p.correo IS NOT NULL AND p.anonimizado_en IS NULL
     ORDER BY 1`,
    [entidadId],
  );
  return r;
}

/** Marca el informe como enviado y deja un mensaje saliente por destinatario (en cola si no hay buzón configurado). */
export async function registrarEnvio(informeId: number, autorId: string, estado: "enviado" | "en_cola") {
  const inf = await obtenerInforme(informeId);
  if (!inf) throw new Error("Informe no encontrado");
  const dest = await destinatariosDe(inf.entidad_id);
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    for (const d of dest) {
      await db.query(
        `INSERT INTO core.mensaje_saliente (persona_id, canal, plantilla, estado)
         SELECT p.id, 'correo', 'informe_entidad', $2 FROM core.persona p WHERE p.correo = $1 LIMIT 1`,
        [d.correo, estado],
      );
    }
    await db.query(
      `UPDATE core.informe_entidad SET enviado_en = now(), enviado_por = $2, destinatarios = $3 WHERE id = $1`,
      [informeId, autorId, dest.map((d) => d.correo)],
    );
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
  return dest;
}
