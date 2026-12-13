-- Flujo de casos creados con Lucero: datos para la revisión antes de publicar.
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS eje text
  CHECK (eje IN ('tecnica','socioemocional','estrategica'));
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS datos_personales_detectados boolean NOT NULL DEFAULT false;
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS revisado_en timestamptz;
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS motivo_rechazo text;
CREATE INDEX IF NOT EXISTS caso_estado_idx ON core.caso (estado, creado_en);
