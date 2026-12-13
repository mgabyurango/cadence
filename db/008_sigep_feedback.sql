-- SIGEP (tarea 1.6) y "Lo que dicen los servidores" (tarea 1.7).
--   docker compose exec -T db psql -U confia -d confia < db/008_sigep_feedback.sql

-- Croma cuenta personas solo hasta 1.000 por consulta: si la entidad tiene más, el número es un piso.
ALTER TABLE core.entidad ADD COLUMN IF NOT EXISTS planta_sigep_minimo boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN core.entidad.planta_sigep_minimo IS
  'true si SIGEP devolvió un conteo con tope (total_is_exact = false): planta_sigep_* es un mínimo';

-- Análisis de los comentarios de las sesiones hecho por la IA (ai-service /feedback-sesion/analisis).
-- Se guarda para no repetir la llamada cada vez que alguien abre el tablero.
CREATE TABLE IF NOT EXISTS core.analisis_feedback (
  id            bigserial PRIMARY KEY,
  curso_id      int NOT NULL REFERENCES core.curso(id),
  anio          smallint NOT NULL,
  n_comentarios int NOT NULL,
  n_sesiones    int NOT NULL,
  resultado     jsonb NOT NULL,                 -- {temas: [...], acciones_sugeridas: [...]}
  simulado      boolean NOT NULL DEFAULT false, -- comentarios del piloto simulado
  creado_por    uuid REFERENCES core.persona(id) ON DELETE SET NULL,
  creado_en     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS analisis_feedback_curso ON core.analisis_feedback (curso_id, anio, creado_en DESC);
