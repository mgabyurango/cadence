-- Vistas para dashboards y Power BI
-- Servidor: su tablero personal
CREATE VIEW analytics.v_servidor_resumen AS
SELECT p.id AS persona_id,
       (SELECT count(*) FROM core.asistencia a WHERE a.persona_id = p.id AND a.valida) AS sesiones,
       (SELECT array_agg(anio ORDER BY anio) FROM core.certificacion c WHERE c.persona_id = p.id) AS anios_certificado,
       (SELECT coalesce(sum(luces),0) FROM core.evento_luces e WHERE e.persona_id = p.id) AS luces,
       (SELECT round(avg(trato),2) FROM core.calificacion_ciudadana q
         WHERE q.persona_id = p.id AND q.en > now() - interval '90 days') AS trato_90d,
       (SELECT count(*) FROM core.calificacion_ciudadana q
         WHERE q.persona_id = p.id AND q.en > now() - interval '90 days') AS calificaciones_90d
FROM core.persona p;

-- Entidad: avance de certificación (regla oficial: ≥ 10 % de quienes atienden)
CREATE MATERIALIZED VIEW analytics.mv_entidad_avance AS
WITH planta AS (
  SELECT entidad_id, count(DISTINCT persona_id) AS atienden
  FROM core.vinculacion WHERE hasta IS NULL AND atiende_ciudadania GROUP BY 1),
cert AS (
  SELECT v.entidad_id, count(DISTINCT c.persona_id) AS certificados
  FROM core.certificacion c
  JOIN core.vinculacion v ON v.persona_id = c.persona_id AND v.hasta IS NULL AND v.atiende_ciudadania
  WHERE c.anio = extract(year FROM now()) GROUP BY 1)
SELECT e.id AS entidad_id, e.nombre, e.sector,
       coalesce(pl.atienden,0) AS planta_atencion,
       e.planta_sigep_servidores + coalesce(e.planta_sigep_contratistas,0) AS planta_sigep_total,
       coalesce(ce.certificados,0) AS certificados,
       round(100.0 * coalesce(ce.certificados,0) / nullif(pl.atienden,0), 1) AS pct_certificado,
       coalesce(ce.certificados,0) >= ceil(0.10 * coalesce(pl.atienden,0)) AND pl.atienden > 0 AS entidad_certificada
FROM core.entidad e
LEFT JOIN planta pl ON pl.entidad_id = e.id
LEFT JOIN cert ce ON ce.entidad_id = e.id;

-- Entidad: calificación ciudadana agregada (privacidad: n ≥ 5)
CREATE MATERIALIZED VIEW analytics.mv_entidad_calificacion_mes AS
SELECT entidad_id, date_trunc('month', en) AS mes, canal,
       count(*) AS n,
       round(avg(trato),2) AS trato_prom,
       round(100.0 * avg((trato <= 3)::int),1) AS pct_trato_bajo,
       round(100.0 * avg((NOT resuelto)::int),1) AS pct_no_resuelto
FROM core.calificacion_ciudadana
GROUP BY 1,2,3 HAVING count(*) >= 5;

-- Secretaría General: ranking entre entidades
CREATE VIEW analytics.v_ranking_entidades AS
SELECT a.entidad_id, a.nombre, a.pct_certificado,
       rank() OVER (ORDER BY a.pct_certificado DESC NULLS LAST) AS puesto_certificacion,
       c.trato_prom,
       rank() OVER (ORDER BY c.trato_prom DESC NULLS LAST) AS puesto_trato
FROM analytics.mv_entidad_avance a
LEFT JOIN LATERAL (
  SELECT round(sum(trato_prom*n)/sum(n),2) AS trato_prom
  FROM analytics.mv_entidad_calificacion_mes m
  WHERE m.entidad_id = a.entidad_id AND m.mes >= date_trunc('month', now()) - interval '3 months'
) c ON true;

-- Equipo central: sesiones mejor calificadas
CREATE VIEW analytics.v_sesiones_ranking AS
SELECT s.id, c.nombre AS curso, s.modalidad, s.inicio,
       count(DISTINCT a.persona_id) AS asistentes,
       round(avg(f.satisfaccion),2) AS satisfaccion, round(avg(f.utilidad),2) AS utilidad,
       count(f.id) AS respuestas_feedback
FROM core.sesion s JOIN core.curso c ON c.id = s.curso_id
LEFT JOIN core.asistencia a ON a.sesion_id = s.id AND a.valida
LEFT JOIN core.feedback_sesion f ON f.sesion_id = s.id
GROUP BY 1,2,3,4;

-- Fecha en que cada punto de atención arranca con Confía (despliegue escalonado, METRICAS §3.1)
CREATE TABLE IF NOT EXISTS analytics.despliegue_por_punto (
  punto_nombre text PRIMARY KEY,
  fecha_inicio date NOT NULL,
  oleada       smallint NOT NULL
);

-- Línea base real: encuestas ciudadanas actuales por entidad y canal
CREATE OR REPLACE VIEW analytics.v_linea_base_entidad AS
SELECT coalesce(e.nombre, r.entidad_nombre) AS entidad,
       e.id AS entidad_id,
       r.canal,
       count(*) AS respuestas,
       round(avg(r.trato), 2) AS trato_prom,
       round(100.0 * avg((r.trato <= 3)::int), 1) AS pct_trato_bajo,
       round(100.0 * avg((NOT r.resuelto)::int), 1) AS pct_no_resuelto,
       round(100.0 * avg((r.recomendaria)::int), 1) AS pct_recomendaria,
       min(r.fecha) AS desde, max(r.fecha) AS hasta
FROM staging.encuesta_canal_respuesta r
LEFT JOIN core.entidad_alias a ON a.alias = r.entidad_nombre
LEFT JOIN core.entidad e ON e.id = a.entidad_id
GROUP BY 1, 2, 3;
