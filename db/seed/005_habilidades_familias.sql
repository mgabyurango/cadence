-- Las 19 familias de habilidades (especificación v2, base de datos del equipo EHS) en el catálogo que usan Lucero y los casos.
-- Las 15 habilidades anteriores se conservan para no romper casos ya publicados. Idempotente.
INSERT INTO core.habilidad (eje, nombre) VALUES
  ('tecnica', 'Oferta distrital y competencias institucionales'),
  ('tecnica', 'Canales, rutas y protocolos generales'),
  ('tecnica', 'Gestión de peticiones'),
  ('tecnica', 'Lenguaje claro y accesibilidad'),
  ('tecnica', 'Herramientas digitales'),
  ('tecnica', 'Gestión pública y normatividad'),
  ('socioemocional', 'Autoconocimiento'),
  ('socioemocional', 'Autorregulación y estrés'),
  ('socioemocional', 'Autocuidado y bienestar'),
  ('socioemocional', 'Empatía y escucha activa'),
  ('socioemocional', 'Comunicación interpersonal'),
  ('socioemocional', 'Contención emocional y PAP'),
  ('estrategica', 'Atención diferencial e inclusión'),
  ('estrategica', 'Conflictos'),
  ('estrategica', 'Situaciones imprevistas'),
  ('estrategica', 'Liderazgo y vocación'),
  ('estrategica', 'Innovación y diseño de experiencias'),
  ('estrategica', 'Seguimiento y evaluación'),
  ('estrategica', 'Atención territorial y articulación')
ON CONFLICT (nombre) DO NOTHING;
