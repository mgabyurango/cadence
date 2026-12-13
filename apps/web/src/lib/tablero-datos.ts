import "server-only";

import { rows } from "@/lib/db";

// Datos compactos (columnas como números/índices) para el tablero interactivo de la Secretaría.
// El navegador filtra y agrega al instante. No viajan nombres ni documentos: solo índices.

export type DatosTablero = {
  anio: number;
  simulado: boolean;
  actualizado: string;
  semanas: string[]; // lunes de cada semana del año (YYYY-MM-DD)
  entidades: { id: number; nombre: string; sector: string; piloto: boolean }[];
  cursos: { id: number; nombre: string; ciclo: number }[];
  canales: string[];
  tipos: string[];
  modalidades: string[];
  /** [entidadIdx, canalIdx, tipoIdx, nuevo(0/1), sesionesValidas, certificado(0/1), recurrente(0/1), activoUltimoMes(0/1)] */
  personas: number[][];
  /** [personaIdx, semanaIdx, modalidadIdx, cursoIdx] — asistencias válidas del año */
  asistencias: number[][];
  /** [personaIdx, semanaIdx] — certificados emitidos en el año */
  certificados: number[][];
  /** [personaIdx, cursoIdx, satisfaccion, utilidad] */
  feedback: number[][];
  /** [personaIdx, cursoIdx, identifica(0/1)] */
  recordacion: number[][];
  /** [personaIdx, mes(0–11), trato13(0/1), noResuelto(0/1), certificado(0/1)] */
  qr: number[][];
  /** Línea base REAL de encuestas: [entidadIdx|-1, canal, n, sumaTrato, nTrato, trato13, noResuelto, recomendaria] */
  lineaBase: [number, string, number, number, number, number, number, number][];
  lineaBaseNombres: string[]; // nombre crudo cuando la entidad no está en el catálogo
  /** Razones REALES de "no resuelto" en las encuestas: [entidadIdx|-1, canal, razonIdx, n] */
  razones: [number, string, number, number][];
  razonesNombres: string[];
};

const MODALIDADES = ["presencial", "virtual_sincronica", "virtual_asincronica"];
const CANALES = ["presencial", "telefonico", "virtual", "territorial", "backoffice"];
const TIPOS = ["servidor_publico", "contratista"];

export async function datosTablero(anio: number): Promise<DatosTablero> {
  const [ent, cur, per, sim] = await Promise.all([
    rows<{ id: number; nombre: string; sector: string | null; piloto: boolean }>(
      `SELECT e.id, e.nombre, coalesce(e.sector, 'Sin sector') AS sector,
              EXISTS (SELECT 1 FROM core.calificacion_ciudadana q WHERE q.entidad_id = e.id) AS piloto
       FROM core.entidad e
       WHERE EXISTS (SELECT 1 FROM core.vinculacion v WHERE v.entidad_id = e.id AND v.hasta IS NULL AND v.atiende_ciudadania)
       ORDER BY e.nombre`,
    ),
    rows<{ id: number; nombre: string; ciclo: number }>(`SELECT id, nombre, coalesce(ciclo, 1)::int AS ciclo FROM core.curso ORDER BY id`),
    rows<{ id: string; entidad_id: number; canal: string; tipo: string; nuevo: boolean; n: number; cert: boolean; rec: boolean; activo: boolean }>(
      `WITH planta AS (
         SELECT DISTINCT ON (v.persona_id) v.persona_id, v.entidad_id, v.canal, v.tipo
         FROM core.vinculacion v WHERE v.hasta IS NULL AND v.atiende_ciudadania
         ORDER BY v.persona_id, v.desde DESC),
       ses AS (
         SELECT a.persona_id, count(DISTINCT a.sesion_id)::int AS n
         FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
         WHERE a.valida AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = $1 GROUP BY 1),
       ultimo_mes AS (SELECT date_trunc('month', max(en)) AS mes FROM core.actividad WHERE extract(year FROM en) = $1)
       SELECT pl.persona_id AS id, pl.entidad_id, pl.canal, pl.tipo,
              coalesce(p.fecha_inicio_atencion > make_date($1::int - 1, 12, 31) - 365, false) AS nuevo,
              coalesce(s.n, 0) AS n,
              EXISTS (SELECT 1 FROM core.certificacion c WHERE c.persona_id = pl.persona_id AND c.anio = $1) AS cert,
              EXISTS (SELECT 1 FROM core.certificacion c WHERE c.persona_id = pl.persona_id AND c.anio < $1) AS rec,
              EXISTS (SELECT 1 FROM core.actividad a, ultimo_mes m
                      WHERE a.persona_id = pl.persona_id AND a.tipo <> 'login' AND date_trunc('month', a.en) = m.mes) AS activo
       FROM planta pl JOIN core.persona p ON p.id = pl.persona_id LEFT JOIN ses s ON s.persona_id = pl.persona_id
       ORDER BY pl.persona_id`,
      [anio],
    ),
    rows<{ s: boolean }>(`SELECT EXISTS (SELECT 1 FROM core.vinculacion WHERE fuente = 'simulado') AS s`),
  ]);

  const idxEnt = new Map(ent.map((e, i) => [e.id, i]));
  const idxCur = new Map(cur.map((c, i) => [c.id, i]));
  const idxPer = new Map(per.map((p, i) => [p.id, i]));

  // Semanas del año: lunes desde la primera semana que toca el año
  const semanas: string[] = [];
  const d = new Date(Date.UTC(anio, 0, 1));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  while (d.getUTCFullYear() <= anio) {
    semanas.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 7);
  }
  const lunes0 = Date.parse(semanas[0]);
  const semanaIdx = (iso: string) => Math.max(0, Math.min(semanas.length - 1, Math.floor((Date.parse(iso) - lunes0) / (7 * 864e5))));

  const [asis, certs, fb, rec, qr, lb, rz] = await Promise.all([
    rows<{ p: string; dia: string; m: string; c: number }>(
      `SELECT a.persona_id AS p, to_char(s.inicio AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS dia, s.modalidad AS m, s.curso_id AS c
       FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
       WHERE a.valida AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = $1`,
      [anio],
    ),
    rows<{ p: string; dia: string }>(`SELECT persona_id AS p, to_char(fecha, 'YYYY-MM-DD') AS dia FROM core.certificacion WHERE anio = $1`, [anio]),
    rows<{ p: string; c: number; s: number; u: number }>(
      `SELECT fb.persona_id AS p, s.curso_id AS c, fb.satisfaccion AS s, fb.utilidad AS u
       FROM core.feedback_sesion fb JOIN core.sesion s ON s.id = fb.sesion_id
       WHERE fb.persona_id IS NOT NULL AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = $1`,
      [anio],
    ),
    rows<{ p: string; c: number; i: boolean }>(
      `SELECT r.persona_id AS p, s.curso_id AS c, r.identifica_aprendizaje AS i
       FROM core.recordacion_respuesta r JOIN core.sesion s ON s.id = r.sesion_id
       WHERE extract(year FROM r.en) = $1 AND r.identifica_aprendizaje IS NOT NULL`,
      [anio],
    ),
    rows<{ p: string; mes: number; bajo: boolean; nores: boolean; cert: boolean }>(
      `SELECT persona_id AS p, extract(month FROM en)::int - 1 AS mes, trato <= 3 AS bajo,
              coalesce(NOT resuelto, false) AS nores, servidor_certificado AS cert
       FROM core.calificacion_ciudadana WHERE extract(year FROM en) = $1`,
      [anio],
    ),
    rows<{ entidad_id: number | null; nombre: string; canal: string; n: number; st: number; nt: number; bajo: number; nores: number; rec: number }>(
      // Agrupa por entidad unificada (db/seed/002_entidades.sql): las variantes del nombre no se repiten
      `SELECT a.entidad_id, coalesce(e.nombre, r.entidad_nombre) AS nombre, r.canal, count(*)::int AS n,
              coalesce(sum(r.trato), 0)::int AS st, count(r.trato)::int AS nt,
              count(*) FILTER (WHERE r.trato <= 3)::int AS bajo,
              count(*) FILTER (WHERE NOT r.resuelto)::int AS nores,
              count(*) FILTER (WHERE r.recomendaria)::int AS rec
       FROM staging.encuesta_canal_respuesta r
       LEFT JOIN core.entidad_alias a ON a.alias = r.entidad_nombre
       LEFT JOIN core.entidad e ON e.id = a.entidad_id
       GROUP BY 1, 2, 3`,
    ),
    rows<{ entidad_id: number | null; canal: string; razon: string; n: number }>(
      `SELECT a.entidad_id, r.canal, trim(r.razon_no_resuelto) AS razon, count(*)::int AS n
       FROM staging.encuesta_canal_respuesta r
       LEFT JOIN core.entidad_alias a ON a.alias = r.entidad_nombre
       WHERE nullif(trim(r.razon_no_resuelto), '') IS NOT NULL
       GROUP BY 1, 2, 3`,
    ),
  ]);

  const razonesNombres = [...new Set(rz.map((r) => r.razon))].sort();
  const idxRazon = new Map(razonesNombres.map((r, i) => [r, i]));
  const razones: DatosTablero["razones"] = rz.map((r) => [
    r.entidad_id === null ? -1 : (idxEnt.get(r.entidad_id) ?? -1), r.canal, idxRazon.get(r.razon)!, r.n,
  ]);

  const nombresLB: string[] = [];
  const lineaBase: DatosTablero["lineaBase"] = lb.map((x) => {
    let i = x.entidad_id === null ? undefined : idxEnt.get(x.entidad_id);
    if (i === undefined) {
      nombresLB.push(x.nombre);
      i = -nombresLB.length; // negativo: índice en lineaBaseNombres
    }
    return [i, x.canal, x.n, x.st, x.nt, x.bajo, x.nores, x.rec];
  });

  const conPersona = <T extends { p: string }>(xs: T[], f: (x: T, i: number) => number[]) =>
    xs.flatMap((x) => {
      const i = idxPer.get(x.p);
      return i === undefined ? [] : [f(x, i)];
    });

  return {
    anio,
    simulado: sim[0]?.s ?? false,
    actualizado: new Date().toISOString(),
    semanas,
    entidades: ent.map((e) => ({ id: e.id, nombre: e.nombre, sector: e.sector ?? "Sin sector", piloto: e.piloto })),
    cursos: cur,
    canales: CANALES,
    tipos: TIPOS,
    modalidades: MODALIDADES,
    personas: per.map((p) => [
      idxEnt.get(p.entidad_id) ?? 0,
      Math.max(0, CANALES.indexOf(p.canal)),
      Math.max(0, TIPOS.indexOf(p.tipo)),
      p.nuevo ? 1 : 0,
      p.n,
      p.cert ? 1 : 0,
      p.rec ? 1 : 0,
      p.activo ? 1 : 0,
    ]),
    asistencias: conPersona(asis, (a, i) => [i, semanaIdx(a.dia), MODALIDADES.indexOf(a.m), idxCur.get(a.c) ?? 0]),
    certificados: conPersona(certs, (c, i) => [i, semanaIdx(c.dia)]),
    feedback: conPersona(fb, (f, i) => [i, idxCur.get(f.c) ?? 0, f.s, f.u]),
    recordacion: conPersona(rec, (r, i) => [i, idxCur.get(r.c) ?? 0, r.i ? 1 : 0]),
    qr: conPersona(qr, (q, i) => [i, q.mes, q.bajo ? 1 : 0, q.nores ? 1 : 0, q.cert ? 1 : 0]),
    lineaBase,
    lineaBaseNombres: nombresLB,
    razones,
    razonesNombres,
  };
}
