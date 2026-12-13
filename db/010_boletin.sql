-- Boletín para todas las entidades (tarea 3.5): próximas sesiones con su enlace de inscripción
-- (Microsoft Bookings) y reconocimientos. Lo redacta la IA con los datos de la plataforma y lo envía la Secretaría.
-- (009 queda reservado para la propuesta de nómina, que no está en main.)

ALTER TABLE core.sesion ADD COLUMN IF NOT EXISTS inscripcion_url text;   -- página de Bookings de la sesión
COMMENT ON COLUMN core.sesion.inscripcion_url IS 'Enlace de inscripción (Microsoft Bookings)';

-- core.newsletter existía en el esquema sin usarse: se completa para guardar borradores y envíos.
ALTER TABLE core.newsletter DROP CONSTRAINT IF EXISTS newsletter_semana_iso_key;   -- varios borradores por semana
ALTER TABLE core.newsletter ALTER COLUMN borrador_md DROP NOT NULL;
ALTER TABLE core.newsletter
  ADD COLUMN IF NOT EXISTS contenido     jsonb,                 -- salida estructurada del ai-service (tras quitar reconocimientos)
  ADD COLUMN IF NOT EXISTS metricas      jsonb,                 -- los datos que vio la IA: trazabilidad
  ADD COLUMN IF NOT EXISTS simulado      boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS creado_por    uuid REFERENCES core.persona(id),
  ADD COLUMN IF NOT EXISTS creado_en     timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS destinatarios text[];                -- correos al momento del envío
CREATE INDEX IF NOT EXISTS newsletter_reciente ON core.newsletter (creado_en DESC);
