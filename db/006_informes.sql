-- Informes motivacionales por entidad (los redacta la IA con los datos de analytics; los envía la Secretaría).
CREATE TABLE IF NOT EXISTS core.informe_entidad (
  id            bigserial PRIMARY KEY,
  entidad_id    int  NOT NULL REFERENCES core.entidad(id),
  anio          smallint NOT NULL,
  contenido     jsonb NOT NULL,          -- salida estructurada del ai-service (titular, logros, oportunidades…)
  metricas      jsonb NOT NULL,          -- los datos que vio la IA: trazabilidad de cada cifra
  simulado      boolean NOT NULL DEFAULT false,
  creado_por    uuid REFERENCES core.persona(id),
  creado_en     timestamptz NOT NULL DEFAULT now(),
  enviado_en    timestamptz,
  enviado_por   uuid REFERENCES core.persona(id),
  destinatarios text[]                    -- correos de los enlaces al momento del envío
);
CREATE INDEX IF NOT EXISTS informe_entidad_reciente ON core.informe_entidad (entidad_id, creado_en DESC);

-- Mensajes salientes: permitir el estado 'en_cola' cuando aún no hay buzón configurado.
COMMENT ON COLUMN core.mensaje_saliente.estado IS 'en_cola, enviado, entregado, leido, fallido';
