-- Racha semanal, liga de la semana (sin ranking) y compi del cuidado (docs/DATOS.md §5).
-- No borra nada. Se puede correr varias veces.

-- Racha semanal: cada persona elige cuántos días por semana quiere practicar (1 a 5) y puede pausarla
-- sin explicar por qué (vacaciones, incapacidad, licencia). Las semanas en pausa no rompen la racha.
CREATE TABLE IF NOT EXISTS core.racha_ajuste (
  persona_id     uuid PRIMARY KEY REFERENCES core.persona(id),
  meta_dias      smallint NOT NULL DEFAULT 3 CHECK (meta_dias BETWEEN 1 AND 5),
  pausada_desde  date,                                 -- NULL = activa
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS core.racha_pausa (          -- pausas ya terminadas
  persona_id uuid NOT NULL REFERENCES core.persona(id),
  desde      date NOT NULL,
  hasta      date NOT NULL,
  PRIMARY KEY (persona_id, desde)
);

-- Compi del cuidado: quién propuso la actividad y una nota corta.
ALTER TABLE core.compi_actividad ADD COLUMN IF NOT EXISTS propuesta_por uuid REFERENCES core.persona(id);
ALTER TABLE core.compi_actividad ADD COLUMN IF NOT EXISTS nota text;
CREATE INDEX IF NOT EXISTS compi_pareja_a_idx ON core.compi_pareja (persona_a) WHERE hasta IS NULL;
CREATE INDEX IF NOT EXISTS compi_pareja_b_idx ON core.compi_pareja (persona_b) WHERE hasta IS NULL;

-- La práctica diaria guarda cada respuesta (contexto 'practica'); la racha y la liga cuentan días con actividad.
CREATE INDEX IF NOT EXISTS evento_luces_persona_en_idx ON core.evento_luces (persona_id, en);
