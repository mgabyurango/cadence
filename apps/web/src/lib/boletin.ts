import "server-only";

import { postIA } from "@/lib/ai";
import { boletinHtml, boletinWhatsapp, limpiarContenido, quitarReconocimiento, type BoletinContenido, type Candidato, type HechosBoletin, type SesionBoletin, type TipoReconocimiento } from "@/lib/boletin-contenido";
import { correoHabilitado, enviarCorreo } from "@/lib/correo";
import { pool, rows } from "@/lib/db";

// Boletín para todas las entidades (tarea 3.5). La IA redacta con los hechos de la plataforma;
// las sesiones, los enlaces y los nombres los pone la plataforma, nunca la IA.

const PERIODO_DIAS = 30; // ventana de los reconocimientos y totales
const CASOS_DIAS = 90; // quien compartió casos con Lucero
const PROXIMAS_DIAS = 60; // sesiones que se anuncian

export type Boletin = {
  id: number;
  semana_iso: string;
  contenido: BoletinContenido;
  metricas: HechosBoletin;
  simulado: boolean;
  creado_en: string;
  publicado_en: string | null;
  destinatarios: string[] | null;
};

const primerNombre = (n: string) => n.split(" ")[0];

function semanaIso(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dia = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dia);
  const inicio = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const semana = Math.ceil(((t.getTime() - inicio.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(semana).padStart(2, "0")}`;
}

export async function tablaBoletinLista() {
  const [r] = await rows<{ ok: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'core' AND table_name = 'newsletter' AND column_name = 'contenido') AS ok`,
  );
  return r.ok;
}

export async function proximasSesiones(dias = PROXIMAS_DIAS): Promise<SesionBoletin[]> {
  return rows<SesionBoletin>(
    `SELECT s.id, c.nombre AS curso, c.ciclo, s.modalidad, s.inicio::text AS inicio, s.duracion_min,
            e.nombre AS anfitriona, s.cupo, (SELECT count(*) FROM core.inscripcion i WHERE i.sesion_id = s.id)::int AS inscritos,
            s.inscripcion_url
     FROM core.sesion s JOIN core.curso c ON c.id = s.curso_id LEFT JOIN core.entidad e ON e.id = s.entidad_anfitriona_id
     WHERE s.inicio > now() AND s.inicio <= now() + make_interval(days => $1::int)
     ORDER BY s.inicio`,
    [dias],
  );
}

/** Los hechos que ve la IA, con los candidatos a reconocimiento y su nombre para mostrar. */
export async function hechosBoletin(): Promise<HechosBoletin> {
  const [proximas, [tot], entidades, personas, compis, [sim]] = await Promise.all([
    proximasSesiones(),
    rows<Record<string, number>>(
      `SELECT (SELECT count(*) FROM core.asistencia WHERE valida AND en > now() - make_interval(days => $1::int))::int AS asistencias_validas,
              (SELECT count(DISTINCT persona_id) FROM core.asistencia WHERE valida AND en > now() - make_interval(days => $1::int))::int AS personas_que_se_entrenaron,
              (SELECT count(*) FROM core.certificacion WHERE fecha > current_date - $1::int)::int AS certificaciones_nuevas,
              (SELECT count(*) FROM core.caso WHERE estado = 'publicado' AND coalesce(revisado_en, creado_en) > now() - make_interval(days => $1::int))::int AS casos_publicados,
              (SELECT count(*) FROM core.compi_actividad WHERE confirmado_a AND confirmado_b AND fecha > current_date - $1::int)::int AS actividades_de_compis`,
      [PERIODO_DIAS],
    ),
    rows<{ id: number; nombre: string; certificaciones_nuevas: number; asistencias: number; pct_certificado: number | null; cumple_meta: boolean | null }>(
      `WITH c AS (SELECT entidad_id, count(*)::int AS n FROM core.certificacion WHERE fecha > current_date - $1::int GROUP BY 1),
            a AS (SELECT v.entidad_id, count(*)::int AS n FROM core.asistencia x
                  JOIN core.vinculacion v ON v.persona_id = x.persona_id AND v.hasta IS NULL
                  WHERE x.valida AND x.en > now() - make_interval(days => $1::int) GROUP BY 1)
       SELECT e.id, e.nombre, coalesce(c.n, 0) AS certificaciones_nuevas, coalesce(a.n, 0) AS asistencias,
              round(m.pct_certificado, 1)::float AS pct_certificado, m.entidad_certificada AS cumple_meta
       FROM core.entidad e LEFT JOIN c ON c.entidad_id = e.id LEFT JOIN a ON a.entidad_id = e.id
       LEFT JOIN analytics.mv_entidad_avance m ON m.entidad_id = e.id
       WHERE e.activa AND (c.n > 0 OR a.n > 0)
       ORDER BY coalesce(c.n, 0) DESC, coalesce(a.n, 0) DESC LIMIT 6`,
      [PERIODO_DIAS],
    ),
    rows<{ nombre: string; entidad: string | null; casos: number; titulos: string[] }>(
      `SELECT p.nombre_mostrar AS nombre, e.nombre AS entidad, count(*)::int AS casos,
              (array_agg(k.titulo ORDER BY k.creado_en DESC))[1:2] AS titulos
       FROM core.caso k JOIN core.persona p ON p.id = k.autor_id AND p.anonimizado_en IS NULL
       LEFT JOIN core.vinculacion v ON v.persona_id = p.id AND v.hasta IS NULL
       LEFT JOIN core.entidad e ON e.id = v.entidad_id
       WHERE k.estado = 'publicado' AND coalesce(k.revisado_en, k.creado_en) > now() - make_interval(days => $1::int)
       GROUP BY p.id, p.nombre_mostrar, e.nombre ORDER BY casos DESC LIMIT 6`,
      [CASOS_DIAS],
    ),
    rows<{ id: number; a: string; b: string; entidad: string | null; actividades: number; tipos: string[] }>(
      `SELECT cp.id, pa.nombre_mostrar AS a, pb.nombre_mostrar AS b, e.nombre AS entidad,
              count(*)::int AS actividades, array_agg(DISTINCT ca.tipo) AS tipos
       FROM core.compi_pareja cp
       JOIN core.compi_actividad ca ON ca.pareja_id = cp.id AND ca.confirmado_a AND ca.confirmado_b AND ca.fecha > current_date - $1::int
       JOIN core.persona pa ON pa.id = cp.persona_a AND pa.anonimizado_en IS NULL
       JOIN core.persona pb ON pb.id = cp.persona_b AND pb.anonimizado_en IS NULL
       LEFT JOIN core.vinculacion v ON v.persona_id = cp.persona_a AND v.hasta IS NULL
       LEFT JOIN core.entidad e ON e.id = v.entidad_id
       WHERE cp.hasta IS NULL
       GROUP BY cp.id, pa.nombre_mostrar, pb.nombre_mostrar, e.nombre ORDER BY actividades DESC, cp.id LIMIT 6`,
      [PERIODO_DIAS * 2],
    ),
    rows<{ simulado: boolean }>(`SELECT EXISTS (SELECT 1 FROM core.persona WHERE correo LIKE 'sim-%@demo.confia') AS simulado`),
  ]);

  const de = (entidad: string | null) => (entidad ? `, de ${entidad}` : "");
  const hoy = new Date();
  return {
    semana_iso: semanaIso(hoy),
    periodo: { desde: new Date(hoy.getTime() - PERIODO_DIAS * 86400000).toISOString().slice(0, 10), hasta: hoy.toISOString().slice(0, 10) },
    totales: tot,
    proximas_sesiones: proximas,
    entidades_candidatas: entidades.map((e): Candidato => ({ ref: `entidad:${e.id}`, nombre: e.nombre, certificaciones_nuevas: e.certificaciones_nuevas, asistencias_validas: e.asistencias, pct_certificado: e.pct_certificado, cumple_meta_10_por_ciento: e.cumple_meta })),
    personas_candidatas: personas.map((p, i): Candidato => ({ ref: `persona:${i + 1}`, nombre: `${primerNombre(p.nombre)}${de(p.entidad)}`, casos_publicados: p.casos, titulos_de_sus_casos: p.titulos })),
    compis_candidatos: compis.map((c): Candidato => ({ ref: `pareja:${c.id}`, nombre: `${primerNombre(c.a)} y ${primerNombre(c.b)}${de(c.entidad)}`, actividades_juntas: c.actividades, tipos: c.tipos })),
    datos_simulados: sim.simulado,
  };
}

const SELECT = `SELECT id, semana_iso, contenido, metricas, simulado, creado_en::text, publicado_en::text, destinatarios FROM core.newsletter`;

export async function obtenerBoletin(id: number) {
  const [b] = await rows<Boletin>(`${SELECT} WHERE id = $1 AND contenido IS NOT NULL`, [id]);
  return b ?? null;
}

export async function ultimoBoletin() {
  if (!(await tablaBoletinLista())) return null;
  const [b] = await rows<Boletin>(`${SELECT} WHERE contenido IS NOT NULL ORDER BY creado_en DESC LIMIT 1`);
  return b ?? null;
}

/** Genera (IA) y guarda un borrador. Lanza Error con mensaje legible. */
export async function generarBoletin(autorId: string): Promise<Boletin> {
  if (!(await tablaBoletinLista())) throw new Error("Falta aplicar la migración db/010_boletin.sql en la base.");
  const h = await hechosBoletin();
  const crudo = await postIA<unknown>("/newsletter/borrador", { semana_iso: h.semana_iso, metricas: h });
  const r = limpiarContenido(crudo, h);
  if ("error" in r) throw new Error(`La IA devolvió un boletín incompleto (${r.error}). Intenta de nuevo.`);
  const [fila] = await rows<{ id: number }>(
    `INSERT INTO core.newsletter (semana_iso, borrador_md, contenido, metricas, simulado, creado_por)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [h.semana_iso, boletinWhatsapp(r.contenido, h), r.contenido, h, h.datos_simulados, autorId],
  );
  return (await obtenerBoletin(fila.id))!;
}

/** Quita un reconocimiento de un borrador aún sin enviar. */
export async function quitarDeBoletin(id: number, tipo: TipoReconocimiento, ref: string) {
  const b = await obtenerBoletin(id);
  if (!b) throw new Error("Boletín no encontrado");
  if (b.publicado_en) throw new Error("Este boletín ya se envió");
  const contenido = quitarReconocimiento(b.contenido, tipo, ref);
  await rows(`UPDATE core.newsletter SET contenido = $2, borrador_md = $3 WHERE id = $1`, [id, contenido, boletinWhatsapp(contenido, b.metricas)]);
  return (await obtenerBoletin(id))!;
}

/** Enlaces con correo de todas las entidades activas, agrupados por entidad. */
export async function destinatariosBoletin() {
  return rows<{ entidad_id: number; correos: string[] }>(
    `SELECT r.entidad_id, array_agg(DISTINCT p.correo) AS correos
     FROM core.rol_usuario r JOIN core.persona p ON p.id = r.persona_id
     JOIN core.entidad e ON e.id = r.entidad_id AND e.activa
     WHERE r.rol = 'enlace_entidad' AND p.correo IS NOT NULL AND p.anonimizado_en IS NULL
     GROUP BY 1`,
  );
}

/** Envía el boletín a los enlaces (un correo por entidad) o lo deja en cola si no hay buzón. */
export async function enviarBoletin(id: number, autorId: string, appUrl: string) {
  const b = await obtenerBoletin(id);
  if (!b) throw new Error("Boletín no encontrado");
  if (b.publicado_en) throw new Error("Este boletín ya se envió");
  const grupos = await destinatariosBoletin();
  if (!grupos.length) throw new Error("No hay enlaces de entidad con correo registrado");
  const estado = correoHabilitado() ? "enviado" : "en_cola";
  if (estado === "enviado") {
    const html = boletinHtml(b.contenido, b.metricas, appUrl);
    for (const g of grupos) await enviarCorreo(g.correos, b.contenido.asunto, html);
  }
  const correos = grupos.flatMap((g) => g.correos);
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query(
      `INSERT INTO core.mensaje_saliente (persona_id, canal, plantilla, estado)
       SELECT p.id, 'correo', 'newsletter', $2 FROM core.persona p WHERE p.correo = ANY($1)`,
      [correos, estado],
    );
    // Canal de WhatsApp (uno a muchos): queda en cola hasta conectar la API de WhatsApp Business.
    await db.query(`INSERT INTO core.mensaje_saliente (persona_id, canal, plantilla, estado) VALUES (NULL, 'whatsapp', 'newsletter', 'en_cola')`);
    await db.query(`UPDATE core.newsletter SET publicado_en = now(), aprobado_por = $2, destinatarios = $3 WHERE id = $1`, [id, autorId, correos]);
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
  return { estado, entidades: grupos.length, correos: correos.length };
}
