-- Los indicadores del reto con su línea base y la meta del piloto (docs/METRICAS.md §1 y §2).
--
--   SELECT * FROM analytics.v_indicadores;            -- año más reciente con datos
--   SELECT * FROM analytics.indicadores(2025);        -- cualquier año
--
-- Una fila por indicador: valor, línea base, meta, si se cumple y de dónde sale cada número.
-- "Con acceso" / "piloto" = entidades donde Confía ya está desplegado (tienen calificaciones del QR).
-- Los números que salen de datos simulados quedan marcados en `fuente_valor` = 'simulado'.

CREATE OR REPLACE FUNCTION analytics.indicadores(p_anio int)
RETURNS TABLE (
  orden        smallint,
  indicador    text,     -- clave estable
  nombre       text,
  unidad       text,     -- '%', 'puntos (1–5)', 'casos'
  sentido      text,     -- 'subir' o 'bajar': hacia dónde es mejor
  valor        numeric,
  linea_base   numeric,
  meta         numeric,
  cumple       boolean,
  cambio_pct   numeric,  -- (valor − línea base) / línea base × 100: la fórmula del reto
  n            int,      -- denominador del valor
  periodo      text,
  fuente_valor text,     -- 'real' o 'simulado'
  fuente_base  text,
  nota         text
)
LANGUAGE sql STABLE AS $$
WITH
sim AS (SELECT id FROM core.persona WHERE correo LIKE 'sim-%@demo.confia'),
piloto AS (   -- entidades con Confía desplegado y su fecha de arranque
  SELECT entidad_id, min(en)::date AS arranque
  FROM core.calificacion_ciudadana GROUP BY 1),
planta AS (   -- personas vigentes que atienden a la ciudadanía
  SELECT DISTINCT ON (v.persona_id) v.persona_id, v.entidad_id
  FROM core.vinculacion v
  WHERE v.hasta IS NULL AND v.atiende_ciudadania
  ORDER BY v.persona_id, v.desde DESC),
acceso AS (SELECT p.persona_id FROM planta p JOIN piloto USING (entidad_id)),

-- 1. Uso activo: hizo algo (no solo abrir) en el último mes con actividad del año
mes AS (SELECT date_trunc('month', max(en)) AS m FROM core.actividad
        WHERE extract(year FROM en AT TIME ZONE 'America/Bogota') = p_anio),
uso AS (
  SELECT count(DISTINCT a.persona_id) AS activos,
         (SELECT count(*) FROM acceso) AS total,
         bool_or(a.persona_id IN (SELECT id FROM sim)) AS simulado
  FROM core.actividad a JOIN acceso USING (persona_id), mes
  WHERE a.tipo <> 'login' AND date_trunc('month', a.en) = mes.m),

-- 2. Recordación a 3 meses
rec AS (
  SELECT count(*) AS total, count(*) FILTER (WHERE identifica_aprendizaje) AS si,
         bool_or(persona_id IN (SELECT id FROM sim)) AS simulado
  FROM core.recordacion_respuesta
  WHERE extract(year FROM en AT TIME ZONE 'America/Bogota') = p_anio AND identifica_aprendizaje IS NOT NULL),

-- 3. Recurrentes: certificados del año con certificación de un año anterior (y lo mismo el año previo)
recu AS (
  SELECT c.anio, count(*) AS cert,
         count(*) FILTER (WHERE EXISTS (SELECT 1 FROM core.certificacion pr
                                        WHERE pr.persona_id = c.persona_id AND pr.anio < c.anio)) AS recurrentes,
         bool_or(c.persona_id IN (SELECT id FROM sim)) AS simulado
  FROM core.certificacion c WHERE c.anio IN (p_anio, p_anio - 1) GROUP BY 1),

-- 4. Satisfacción ciudadana en las entidades del piloto (METRICAS §3.2): mismo instrumento (QR por
--    servidor), mismas entidades y mismo periodo; valor = atendidos por personas certificadas,
--    línea base = atendidos por personas sin certificar. Comparar QR con las encuestas actuales mezcla
--    instrumentos distintos, así que las encuestas reales quedan solo como referencia en la nota.
qr AS (
  SELECT q.servidor_certificado AS cert, count(q.trato) AS n, avg(q.trato) AS trato,
         100.0 * avg((q.trato <= 3)::int) AS bajo,
         100.0 * avg((NOT q.resuelto)::int) AS nores,
         bool_or(q.persona_id IN (SELECT id FROM sim)) AS simulado
  FROM core.calificacion_ciudadana q JOIN piloto p USING (entidad_id)
  WHERE q.trato IS NOT NULL AND extract(year FROM q.en AT TIME ZONE 'America/Bogota') = p_anio
  GROUP BY 1),
despues AS (SELECT * FROM qr WHERE cert),
antes   AS (SELECT * FROM qr WHERE NOT cert),
encuesta AS (   -- referencia real: encuestas actuales de las mismas entidades
  SELECT avg(r.trato) AS trato, 100.0 * avg((r.trato <= 3)::int) AS bajo,
         100.0 * avg((NOT r.resuelto)::int) AS nores
  FROM staging.encuesta_canal_respuesta r
  JOIN core.entidad_alias a ON a.alias = r.entidad_nombre
  JOIN piloto p ON p.entidad_id = a.entidad_id
  WHERE r.trato IS NOT NULL),

-- 5. Casos creados por servidores y publicados
casos AS (
  SELECT count(*) AS n FROM core.caso
  WHERE estado = 'publicado' AND (autor_id IS NOT NULL OR origen = 'lucero_chat')
    AND extract(year FROM creado_en AT TIME ZONE 'America/Bogota') = p_anio),

filas (orden, indicador, nombre, unidad, sentido, valor, linea_base, meta, n, periodo, fuente_valor, fuente_base, nota) AS (
  SELECT 1, 'uso_activo', 'Uso activo mensual', '%', 'subir',
         CASE WHEN mes.m IS NOT NULL THEN round(100.0 * u.activos / nullif(u.total, 0), 1) END, 0::numeric, 45::numeric,
         u.total::int, to_char(mes.m, 'YYYY-MM'),
         CASE WHEN u.simulado THEN 'simulado' ELSE 'real' END, 'no existía',
         'Personas con acceso que hicieron al menos una acción (no solo abrir) en el mes.'
  FROM uso u, mes
  UNION ALL
  SELECT 2, 'recordacion', 'Recuerda un aprendizaje a 3 meses', '%', 'subir',
         round(100.0 * r.si / nullif(r.total, 0), 1), NULL, 70,
         r.total::int, p_anio::text,
         CASE WHEN r.simulado THEN 'simulado' ELSE 'real' END, 'no se medía',
         'Responde a los 90 días e identifica al menos un aprendizaje de la sesión.'
  FROM rec r
  UNION ALL
  SELECT 3, 'recurrentes', 'Cuidadores recurrentes', '%', 'subir',
         round(100.0 * a.recurrentes / nullif(a.cert, 0), 1),
         round(100.0 * b.recurrentes / nullif(b.cert, 0), 1),
         round(100.0 * b.recurrentes / nullif(b.cert, 0), 1) + 10,
         a.cert::int, p_anio::text,
         CASE WHEN a.simulado THEN 'simulado' ELSE 'real' END,
         CASE WHEN b.cert IS NULL THEN 'sin datos'
              WHEN b.simulado THEN 'simulado ' || (p_anio - 1) ELSE 'real ' || (p_anio - 1) END,
         'Certificados del año que ya se habían certificado antes. Meta: +10 puntos frente al año anterior'
         || CASE WHEN b.recurrentes = 0 THEN ' (el año anterior no tiene histórico previo, por eso su base es 0).' ELSE '.' END
  FROM (SELECT 1) x
  LEFT JOIN recu a ON a.anio = p_anio
  LEFT JOIN recu b ON b.anio = p_anio - 1
  UNION ALL
  SELECT 4, 'satisfaccion', 'Satisfacción con el trato (promedio)', 'puntos (1–5)', 'subir',
         round(d.trato, 2), round(an.trato, 2), NULL,
         d.n::int, p_anio::text,
         CASE WHEN d.simulado THEN 'simulado' ELSE 'real' END,
         CASE WHEN an.simulado THEN 'simulado: QR sin certificar' ELSE 'real: QR sin certificar' END,
         'Fórmula del reto en cambio_pct. Con un promedio cercano a 5 casi no se mueve: ver las filas siguientes. '
         || 'Encuestas actuales (reales): ' || replace(to_char(e.trato, 'FM0.00'), '.', ',') || '.'
  FROM (SELECT 1) x LEFT JOIN antes an ON true LEFT JOIN despues d ON true LEFT JOIN encuesta e ON true
  UNION ALL
  SELECT 5, 'trato_bajo', 'Calificaciones de trato 1–3', '%', 'bajar',
         round(d.bajo, 1), round(an.bajo, 1), round(an.bajo * 0.8, 1),
         d.n::int, p_anio::text,
         CASE WHEN d.simulado THEN 'simulado' ELSE 'real' END,
         CASE WHEN an.simulado THEN 'simulado: QR sin certificar' ELSE 'real: QR sin certificar' END,
         'Meta: −20 % frente a quienes no se han certificado. Encuestas actuales (reales): '
         || replace(to_char(e.bajo, 'FM990.0'), '.', ',') || ' %. Ojo: quien se certifica puede ser más comprometido de entrada.'
  FROM (SELECT 1) x LEFT JOIN antes an ON true LEFT JOIN despues d ON true LEFT JOIN encuesta e ON true
  UNION ALL
  SELECT 6, 'no_resuelto', 'Trámites no resueltos', '%', 'bajar',
         round(d.nores, 1), round(an.nores, 1), round(an.nores * 0.85, 1),
         d.n::int, p_anio::text,
         CASE WHEN d.simulado THEN 'simulado' ELSE 'real' END,
         CASE WHEN an.simulado THEN 'simulado: QR sin certificar' ELSE 'real: QR sin certificar' END,
         'Meta: −15 % frente a quienes no se han certificado. Encuestas actuales (reales): '
         || replace(to_char(e.nores, 'FM990.0'), '.', ',') || ' %.'
  FROM (SELECT 1) x LEFT JOIN antes an ON true LEFT JOIN despues d ON true LEFT JOIN encuesta e ON true
  UNION ALL
  SELECT 7, 'casos_publicados', 'Casos creados por servidores y publicados', 'casos', 'subir',
         c.n, 0, 150, NULL, p_anio::text, 'real', 'no existía',
         'Casos que salen de relatos con Lucero y pasan la revisión del equipo central.'
  FROM casos c
)
SELECT f.orden::smallint, f.indicador, f.nombre, f.unidad, f.sentido,
       f.valor, f.linea_base, f.meta,
       CASE WHEN f.valor IS NULL OR f.meta IS NULL THEN NULL
            WHEN f.sentido = 'subir' THEN f.valor >= f.meta
            ELSE f.valor <= f.meta END,
       round(100.0 * (f.valor - f.linea_base) / nullif(f.linea_base, 0), 1),
       f.n, f.periodo, CASE WHEN f.valor IS NULL THEN 'sin datos' ELSE f.fuente_valor END, f.fuente_base, f.nota
FROM filas f
ORDER BY f.orden
$$;

-- Año más reciente con certificaciones o actividad
CREATE OR REPLACE VIEW analytics.v_indicadores AS
SELECT * FROM analytics.indicadores((
  SELECT coalesce(max(a), extract(year FROM now())::int) FROM (
    SELECT max(anio)::int AS a FROM core.certificacion
    UNION ALL SELECT max(extract(year FROM en AT TIME ZONE 'America/Bogota'))::int FROM core.actividad) x));

COMMENT ON VIEW analytics.v_indicadores IS
  'Indicadores del reto (METRICAS.md §1–2): valor, línea base y meta. fuente_valor = simulado cuando sale del piloto simulado.';
