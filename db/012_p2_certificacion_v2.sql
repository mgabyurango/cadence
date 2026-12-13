-- P2 · La certificación pasa a las reglas v2 (docs/academico/): Fundamentos de la Confianza + Cultivando Confianza.
-- Reemplaza la regla de "3 sesiones válidas en el año" del Plan Anual 2026 (decisión del equipo, 13 dic 2026).
--
-- 1) Cada diploma (Fundamentos o Cultivando) queda registrado en core.certificacion. Así el tablero, los indicadores,
--    los informes y el boletín cuentan los diplomas v2 sin cambiar sus consultas. Los certificados históricos
--    (regla de 3 sesiones) se conservan: no se revocan.
-- 2) academico.nivel(año) da el avance de cada persona hacia su próximo diploma, en la misma escala que usaba el
--    tablero (0 sin iniciar, 1 en curso, 2 a un paso, 3 cumple los requisitos), en lugar de contar sesiones.

-- ---------- 1. Diploma → core.certificacion ----------
CREATE OR REPLACE FUNCTION academico.registrar_certificacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO core.certificacion (persona_id, anio, entidad_id, fecha, sesiones, codigo_verificacion)
  SELECT NEW.persona_id,
         extract(year FROM NEW.emitido_en AT TIME ZONE 'America/Bogota')::smallint,
         (SELECT v.entidad_id FROM core.vinculacion v WHERE v.persona_id = NEW.persona_id
          ORDER BY (v.hasta IS NULL) DESC, v.desde DESC LIMIT 1),
         (NEW.emitido_en AT TIME ZONE 'America/Bogota')::date,
         0,                     -- en v2 no se certifica por sesiones
         NEW.codigo
  ON CONFLICT (persona_id, anio) DO NOTHING;   -- un registro por persona y año: basta con el primer diploma del año
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS diploma_registra_certificacion ON academico.diploma;
CREATE TRIGGER diploma_registra_certificacion AFTER INSERT ON academico.diploma
  FOR EACH ROW EXECUTE FUNCTION academico.registrar_certificacion();

-- Diplomas que ya existían antes de esta migración
INSERT INTO core.certificacion (persona_id, anio, entidad_id, fecha, sesiones, codigo_verificacion)
SELECT d.persona_id, extract(year FROM d.emitido_en AT TIME ZONE 'America/Bogota')::smallint,
       (SELECT v.entidad_id FROM core.vinculacion v WHERE v.persona_id = d.persona_id ORDER BY (v.hasta IS NULL) DESC, v.desde DESC LIMIT 1),
       (d.emitido_en AT TIME ZONE 'America/Bogota')::date, 0, d.codigo
FROM academico.diploma d
ON CONFLICT DO NOTHING;

-- ---------- 2. Avance hacia el próximo diploma ----------
-- Quien no tiene diploma de Fundamentos de años anteriores avanza en Fundamentos: 9 cursos + evaluación integradora = 10 pasos.
--   10 → 3 (cumple) · 9 → 2 (a un paso) · 1–8 → 1 (en curso) · 0 → 0
-- Quien ya lo tiene avanza en Cultivando: UA aprobadas en el año que no consumió un diploma de otro año.
--   ≥ 12 → 3 · ≥ 10 → 2 · > 0 → 1 · 0 → 0
CREATE OR REPLACE FUNCTION academico.nivel(p_anio int)
RETURNS TABLE (persona_id uuid, n int, pasos_fundamentos int, ua_cultivando numeric)
LANGUAGE sql STABLE AS $$
  WITH lim AS (
    SELECT make_timestamptz(p_anio, 1, 1, 0, 0, 0, 'America/Bogota')     AS ini,
           make_timestamptz(p_anio + 1, 1, 1, 0, 0, 0, 'America/Bogota') AS fin),
  fund_antes AS (
    SELECT DISTINCT d.persona_id FROM academico.diploma d, lim
    WHERE d.programa = 'fundamentos' AND d.emitido_en < lim.ini),
  cursos AS (
    SELECT a.persona_id, count(*)::int AS c FROM academico.actividad_aprobada a, lim
    WHERE a.curso_id LIKE 'F-%' AND a.aprobado_en < lim.fin GROUP BY 1),
  integ AS (
    SELECT DISTINCT e.persona_id FROM academico.evaluacion_integradora e, lim
    WHERE e.puntaje >= 0.8 AND e.errores_criticos = 0 AND e.en < lim.fin),
  ua AS (
    SELECT a.persona_id, sum(c.ua) AS ua
    FROM academico.actividad_aprobada a
    JOIN academico.curso c ON c.id = a.curso_id
    LEFT JOIN academico.ua_consumo u ON u.persona_id = a.persona_id AND u.curso_id = a.curso_id
    LEFT JOIN academico.diploma d ON d.id = u.diploma_id
    CROSS JOIN lim
    WHERE c.programa IN ('cultivando', 'miercoles') AND a.aprobado_en >= lim.ini AND a.aprobado_en < lim.fin
      AND (d.id IS NULL OR (d.emitido_en >= lim.ini AND d.emitido_en < lim.fin))
    GROUP BY 1),
  gente AS (
    SELECT persona_id FROM cursos UNION SELECT persona_id FROM integ
    UNION SELECT persona_id FROM ua UNION SELECT persona_id FROM fund_antes)
  SELECT g.persona_id,
         CASE WHEN fa.persona_id IS NOT NULL THEN
                CASE WHEN coalesce(ua.ua, 0) >= 12 THEN 3 WHEN coalesce(ua.ua, 0) >= 10 THEN 2 WHEN coalesce(ua.ua, 0) > 0 THEN 1 ELSE 0 END
              ELSE
                CASE WHEN coalesce(c.c, 0) + (i.persona_id IS NOT NULL)::int >= 10 THEN 3
                     WHEN coalesce(c.c, 0) + (i.persona_id IS NOT NULL)::int = 9 THEN 2
                     WHEN coalesce(c.c, 0) + (i.persona_id IS NOT NULL)::int > 0 THEN 1 ELSE 0 END
         END AS n,
         (coalesce(c.c, 0) + (i.persona_id IS NOT NULL)::int)::int AS pasos_fundamentos,
         coalesce(ua.ua, 0) AS ua_cultivando
  FROM gente g
  LEFT JOIN fund_antes fa ON fa.persona_id = g.persona_id
  LEFT JOIN cursos c ON c.persona_id = g.persona_id
  LEFT JOIN integ i ON i.persona_id = g.persona_id
  LEFT JOIN ua ON ua.persona_id = g.persona_id
$$;

COMMENT ON FUNCTION academico.nivel(int) IS
  'Avance hacia el próximo diploma (0 sin iniciar, 1 en curso, 2 a un paso, 3 cumple). Fundamentos: 10 pasos; Cultivando: 12 UA.';
