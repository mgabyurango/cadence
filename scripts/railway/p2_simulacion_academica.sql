-- Avance SIMULADO en el sistema académico v2 para las personas demo (correo @demo.confia).
-- Versión SQL de etl/simular_academico.py, para correrla desde el panel de Railway (pestaña Data → Query).
-- Requiere haber corrido etl/simular_piloto.py antes. Se puede repetir. Todo queda con fuente 'simulado'.
--   Certificado 2026 (3 sesiones) → diploma Fundamentos 2026 con sus 9 cursos y la evaluación integradora.
--   Sin certificado 2026: 1 sesión válida → 3 cursos (en curso); 2 o más → 9 cursos (a un paso).
BEGIN;

DELETE FROM academico.ua_consumo WHERE persona_id IN (SELECT id FROM core.persona WHERE correo LIKE '%@demo.confia');
DELETE FROM academico.diploma WHERE persona_id IN (SELECT id FROM core.persona WHERE correo LIKE '%@demo.confia');
DELETE FROM academico.ruta WHERE persona_id IN (SELECT id FROM core.persona WHERE correo LIKE '%@demo.confia');
DELETE FROM academico.resultado_familia WHERE intento_id IN (
  SELECT id FROM academico.diagnostico_intento WHERE persona_id IN (SELECT id FROM core.persona WHERE correo LIKE '%@demo.confia'));
DELETE FROM academico.diagnostico_intento WHERE persona_id IN (SELECT id FROM core.persona WHERE correo LIKE '%@demo.confia');
DELETE FROM academico.actividad_aprobada WHERE persona_id IN (SELECT id FROM core.persona WHERE correo LIKE '%@demo.confia');
DELETE FROM academico.evaluacion_integradora WHERE persona_id IN (SELECT id FROM core.persona WHERE correo LIKE '%@demo.confia');

DROP TABLE IF EXISTS academico._sim_gente;
CREATE TABLE academico._sim_gente AS
SELECT p.id AS persona_id, c.fecha,
       (SELECT count(DISTINCT a.sesion_id) FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
        WHERE a.persona_id = p.id AND a.valida AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = 2026)::int AS n,
       row_number() OVER (ORDER BY p.id) AS i
FROM core.persona p
JOIN core.vinculacion v ON v.persona_id = p.id AND v.hasta IS NULL AND v.atiende_ciudadania
LEFT JOIN core.certificacion c ON c.persona_id = p.id AND c.anio = 2026
WHERE p.correo LIKE '%@demo.confia';

WITH cursos(k, id) AS (VALUES (1,'F-TEC-01'),(2,'F-TEC-02'),(3,'F-TEC-03'),(4,'F-TEC-04'),(5,'F-EST-01'),
                              (6,'F-EST-02'),(7,'F-EST-03'),(8,'F-SOC-01'),(9,'F-SOC-02'))
INSERT INTO academico.actividad_aprobada (persona_id, curso_id, puntaje, fuente, aprobado_en)
SELECT g.persona_id, c.id, CASE WHEN c.id LIKE 'F-SOC%' THEN NULL ELSE 0.9 END, 'simulado',
       (CASE WHEN g.fecha IS NOT NULL THEN greatest(date '2026-03-02' + c.k, g.fecha - (11 - c.k) * 7)
             ELSE date '2026-03-02' + c.k * 20 END + time '10:00') AT TIME ZONE 'America/Bogota'
FROM academico._sim_gente g JOIN cursos c
  ON c.k <= CASE WHEN g.fecha IS NOT NULL THEN 9 WHEN g.n = 1 THEN 3 WHEN g.n >= 2 THEN 9 ELSE 0 END;

INSERT INTO academico.evaluacion_integradora (persona_id, intento, puntaje, errores_criticos, fuente, en)
SELECT persona_id, 1, 0.9, 0, 'simulado', ((fecha - 3) + time '15:00') AT TIME ZONE 'America/Bogota'
FROM academico._sim_gente WHERE fecha IS NOT NULL;

-- El certificado de 3 sesiones de 2026 se reemplaza por el del diploma (el trigger de db/012 lo vuelve a crear)
DELETE FROM core.certificacion c USING academico._sim_gente g WHERE c.persona_id = g.persona_id AND c.anio = 2026 AND g.fecha IS NOT NULL;
INSERT INTO academico.diploma (persona_id, programa, numero, codigo, emitido_en)
SELECT persona_id, 'fundamentos', 1, 'FUN-2026-SIM' || lpad(i::text, 5, '0'), (fecha + time '16:00') AT TIME ZONE 'America/Bogota'
FROM academico._sim_gente WHERE fecha IS NOT NULL;

DROP TABLE academico._sim_gente;
REFRESH MATERIALIZED VIEW analytics.mv_entidad_avance;
COMMIT;

-- Resultado (debe mostrar cuántas personas van en curso, a un paso y cumplen)
SELECT CASE n WHEN 1 THEN 'en curso' WHEN 2 THEN 'a un paso' WHEN 3 THEN 'cumplen' ELSE 'sin iniciar' END AS nivel_2026, count(*) AS personas
FROM academico.nivel(2026) GROUP BY n ORDER BY n;
