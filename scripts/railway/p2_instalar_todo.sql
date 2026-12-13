-- GENERADO por scripts/railway/armar-p2.sh. Instala el sistema académico v2 (P2) en una base que ya tiene
-- las migraciones del equipo (001–008 y 010) y la simulación del piloto. Se puede repetir sin duplicar.

-- ==================== db/009_p2_academico.sql ====================
-- P2 · Sistema académico v2: Fundamentos de la Confianza, diagnóstico de 50 preguntas, rutas Cultivando Confianza
-- por Unidades de Aprendizaje (UA), diplomas, y registro del agente EHS. Especificación: docs/academico/.
--
-- Va en un esquema propio (`academico`) para no tocar las tablas de `core` que usan los tableros de P1
-- (sesion, asistencia, certificacion con la regla de 3 sesiones). Solo referencia core.persona.
-- No destructivo: solo CREATE ... IF NOT EXISTS. Las puntuaciones y reglas viven en la app
-- (apps/web/src/lib/academico/motor.ts); aquí se guardan entradas, snapshots y resultados.
CREATE SCHEMA IF NOT EXISTS academico;

-- ============ Taxonomía ============
CREATE TABLE IF NOT EXISTS academico.familia (
  id        text PRIMARY KEY,                          -- 'TEC-01' … 'EST-07'
  categoria text NOT NULL CHECK (categoria IN ('tecnica','socioemocional','estrategica')),
  nombre    text NOT NULL
);

-- ============ Catálogo ============
-- Curso = unidad académica con objetivos y evaluación. Las sesiones agendadas siguen en core.sesion.
CREATE TABLE IF NOT EXISTS academico.curso (
  id                 text PRIMARY KEY,                 -- permanente: 'F-TEC-01', 'C-TEC-01-1', 'I-01', 'K-…'
  nombre             text NOT NULL,
  programa           text NOT NULL CHECK (programa IN ('fundamentos','cultivando','miercoles')),
  categoria          text CHECK (categoria IN ('tecnica','socioemocional','estrategica')), -- principal (cuenta en una sola constelación)
  familia_id         text REFERENCES academico.familia(id),           -- principal; NULL solo en experiencias transversales
  secundarias        text[] NOT NULL DEFAULT '{}',
  formato            text NOT NULL,                    -- gamificada, taller, voz_experta, historia, microcurso, curso_profundo, laboratorio, discusion
  modalidades        text[] NOT NULL DEFAULT '{}',     -- presencial, virtual_sincronica, virtual_asincronica
  metodologia        text,                             -- gamificacion_casos, taller_experiencial, historias, discusion_casos
  ua                 numeric(4,1) NOT NULL DEFAULT 0 CHECK (ua >= 0),
  justificacion_ua   text,
  inspiracion        boolean NOT NULL DEFAULT false,   -- etiqueta transversal, no cuarta categoría
  ejes_modelo        text[] NOT NULL DEFAULT '{}',     -- Hacer, Contener, Solucionar, Reaccionar
  poblacion          text NOT NULL DEFAULT 'transversal',
  objetivos          text,
  contenidos         text,
  duracion_min       int,
  criterio_aprobacion text,
  origen_necesidad   text,
  fuentes            jsonb NOT NULL DEFAULT '[]',      -- [{documento, ubicacion, verificado:boolean}]
  clasificacion_original text,
  estado             text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','en_validacion','publicado','archivado')),
  version            int NOT NULL DEFAULT 1,
  sintetico          boolean NOT NULL DEFAULT false,   -- catálogo de prueba: se muestra como "datos sintéticos"
  disponible_desde   date,
  creado_en          timestamptz NOT NULL DEFAULT now(),
  actualizado_en     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS curso_familia_idx ON academico.curso (familia_id) WHERE estado = 'publicado';

CREATE TABLE IF NOT EXISTS academico.curso_version (  -- historial: nunca se borra progreso por editar un curso
  curso_id   text NOT NULL REFERENCES academico.curso(id),
  version    int  NOT NULL,
  datos      jsonb NOT NULL,
  por        uuid REFERENCES core.persona(id),
  en         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (curso_id, version)
);

-- ============ Diagnóstico ============
CREATE TABLE IF NOT EXISTS academico.diagnostico_version (
  id        text PRIMARY KEY,                          -- '2.0-propuesta'
  banco     jsonb NOT NULL,                            -- preguntas, opciones, puntos, familias, role_mapping
  activa    boolean NOT NULL DEFAULT false,
  nota      text,
  creada_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS academico.diagnostico_intento (
  id          bigserial PRIMARY KEY,
  persona_id  uuid NOT NULL REFERENCES core.persona(id),
  version_id  text NOT NULL REFERENCES academico.diagnostico_version(id),
  estado      text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','enviado')),
  contexto    jsonb NOT NULL DEFAULT '{}',             -- A01–A05 (sin puntos)
  respuestas  jsonb NOT NULL DEFAULT '{}',             -- {q:{Q01:'B'}, r:{R01:3}, m:[…], intereses:[…], modalidades:[…]}
  creado_en   timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  enviado_en  timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS diagnostico_borrador_unico ON academico.diagnostico_intento (persona_id) WHERE estado = 'borrador';

-- Resultado por familia con precisión completa; se redondea solo al mostrar. Privado del servidor.
CREATE TABLE IF NOT EXISTS academico.resultado_familia (
  intento_id   bigint NOT NULL REFERENCES academico.diagnostico_intento(id),
  familia_id   text NOT NULL REFERENCES academico.familia(id),
  k            double precision,
  r            double precision,
  c            double precision,
  s            double precision,
  p            double precision,
  nivel        text NOT NULL,
  incierta     boolean NOT NULL,
  discrepancia boolean NOT NULL,
  fuentes      text[] NOT NULL,
  PRIMARY KEY (intento_id, familia_id)
);

-- ============ Rutas Cultivando Confianza ============
CREATE TABLE IF NOT EXISTS academico.ruta (
  id                    bigserial PRIMARY KEY,
  persona_id            uuid NOT NULL REFERENCES core.persona(id),
  intento_id            bigint NOT NULL REFERENCES academico.diagnostico_intento(id),
  version_reglas        text NOT NULL,
  estado                text NOT NULL DEFAULT 'propuesta' CHECK (estado IN ('propuesta','aceptada','reemplazada','certificada')),
  estado_oferta         text NOT NULL CHECK (estado_oferta IN ('completa','incompleta','pendiente_oferta')),
  motivacion            double precision,              -- privado: nunca se muestra a jefes ni enlaces
  inspiracion_requerida smallint NOT NULL,
  snapshot              jsonb NOT NULL,                -- ruta completa: objetivos, alternativas, justificación, prioridades
  eleccion              jsonb,                         -- {familia: curso_id} elegida por la persona
  creada_en             timestamptz NOT NULL DEFAULT now(),
  aceptada_en           timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS ruta_vigente_unica ON academico.ruta (persona_id) WHERE estado IN ('propuesta','aceptada');

-- ============ Progreso, UA y diplomas ============
CREATE TABLE IF NOT EXISTS academico.actividad_aprobada (
  persona_id  uuid NOT NULL REFERENCES core.persona(id),
  curso_id    text NOT NULL REFERENCES academico.curso(id),
  puntaje     numeric(5,4),                            -- 0..1 en evaluaciones digitales
  fuente      text NOT NULL CHECK (fuente IN ('evaluacion','rubrica','asistencia_rubrica','manual_ehs','simulado')),
  aprobado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (persona_id, curso_id)                   -- repetir un curso no da UA adicionales
);

CREATE TABLE IF NOT EXISTS academico.evaluacion_integradora (
  persona_id        uuid NOT NULL REFERENCES core.persona(id),
  intento           int  NOT NULL,
  puntaje           numeric(5,4) NOT NULL,
  errores_criticos  int  NOT NULL DEFAULT 0,
  fuente            text NOT NULL DEFAULT 'evaluacion',
  en                timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (persona_id, intento)
);

CREATE TABLE IF NOT EXISTS academico.diploma (
  id          bigserial PRIMARY KEY,
  persona_id  uuid NOT NULL REFERENCES core.persona(id),
  programa    text NOT NULL CHECK (programa IN ('fundamentos','cultivando')),
  numero      int  NOT NULL,                           -- Cultivando 1, 2, 3…: continuidad, no nivel
  codigo      text NOT NULL UNIQUE,                    -- verificable
  ruta_id     bigint UNIQUE REFERENCES academico.ruta(id), -- idempotencia: un diploma por ruta
  ua          numeric(5,1),
  emitido_en  timestamptz NOT NULL DEFAULT now(),
  ceremonia_en timestamptz,
  pin_entregado_en timestamptz,
  UNIQUE (persona_id, programa, numero)
);
CREATE UNIQUE INDEX IF NOT EXISTS diploma_fundamentos_unico ON academico.diploma (persona_id) WHERE programa = 'fundamentos';

CREATE TABLE IF NOT EXISTS academico.ua_consumo (      -- una actividad solo cuenta para un diploma, nunca se traslada
  persona_id  uuid NOT NULL REFERENCES core.persona(id),
  curso_id    text NOT NULL REFERENCES academico.curso(id),
  diploma_id  bigint NOT NULL REFERENCES academico.diploma(id),
  ua          numeric(4,1) NOT NULL,
  PRIMARY KEY (persona_id, curso_id)
);

-- ============ Agente EHS ============
CREATE TABLE IF NOT EXISTS academico.agente_ejecucion (
  id         bigserial PRIMARY KEY,
  tarea      text NOT NULL,                            -- clasificar_curso, cobertura, …
  entrada    jsonb NOT NULL,
  salida     jsonb,
  estado     text NOT NULL CHECK (estado IN ('ok','error')),
  error      text,
  modelo     text,
  por        uuid REFERENCES core.persona(id),
  en         timestamptz NOT NULL DEFAULT now()
);

-- ==================== db/seed/003_academico.sql ====================
-- GENERADO por apps/web/scripts/semilla-academico.mjs desde la especificación v2. No editar a mano.
-- Todo es PROPUESTA del equipo, no oferta oficial. El catálogo complementario es sintético (sintetico = true).
BEGIN;
-- Familias (19)
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('TEC-01', 'tecnica', 'Oferta distrital y competencias institucionales') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('TEC-02', 'tecnica', 'Canales, rutas y protocolos generales') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('TEC-03', 'tecnica', 'Gestión de peticiones') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('TEC-04', 'tecnica', 'Lenguaje claro y accesibilidad') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('TEC-05', 'tecnica', 'Herramientas digitales') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('TEC-06', 'tecnica', 'Gestión pública y normatividad') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('SOC-01', 'socioemocional', 'Autoconocimiento') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('SOC-02', 'socioemocional', 'Autorregulación y estrés') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('SOC-03', 'socioemocional', 'Autocuidado y bienestar') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('SOC-04', 'socioemocional', 'Empatía y escucha activa') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('SOC-05', 'socioemocional', 'Comunicación interpersonal') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('SOC-06', 'socioemocional', 'Contención emocional y PAP') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('EST-01', 'estrategica', 'Atención diferencial e inclusión') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('EST-02', 'estrategica', 'Conflictos') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('EST-03', 'estrategica', 'Situaciones imprevistas') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('EST-04', 'estrategica', 'Liderazgo y vocación') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('EST-05', 'estrategica', 'Innovación y diseño de experiencias') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('EST-06', 'estrategica', 'Seguimiento y evaluación') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
INSERT INTO academico.familia (id, categoria, nombre) VALUES ('EST-07', 'estrategica', 'Atención territorial y articulación') ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;
-- Fundamentos de la Confianza (9)
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES ('F-TEC-01', 'Conoce tu Distrito', 'fundamentos', 'tecnica', 'TEC-01', ARRAY[]::text[], 'gamificada',
             ARRAY['virtual_asincronica']::text[], 'gamificacion_casos', 0, 'Estructura, entidades, competencias y oferta distrital. Primer curso: nivela al grupo.',
             NULL, '80 % en la evaluación, con retroalimentación y reintentos',
             '[{"documento":"Especificación v2 (propuesta del equipo)","ubicacion":"docs/academico/prompt_maestro_confianza_v2.md §4","verificado":false}]'::jsonb, 'publicado')
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES ('F-TEC-02', 'Bogotá al alcance de todos', 'fundamentos', 'tecnica', 'TEC-02', ARRAY['TEC-05']::text[], 'gamificada',
             ARRAY['virtual_asincronica']::text[], 'gamificacion_casos', 0, 'Red CADE, Línea 195, canales, portales y consulta.',
             NULL, '80 % en la evaluación, con retroalimentación y reintentos',
             '[{"documento":"Especificación v2 (propuesta del equipo)","ubicacion":"docs/academico/prompt_maestro_confianza_v2.md §4","verificado":false}]'::jsonb, 'publicado')
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES ('F-TEC-03', 'Orientar también es servir', 'fundamentos', 'tecnica', 'TEC-01', ARRAY['TEC-02','TEC-04']::text[], 'gamificada',
             ARRAY['virtual_asincronica']::text[], 'gamificacion_casos', 0, 'Necesidades, direccionamiento, búsqueda, lenguaje claro y límites del rol.',
             NULL, '80 % en la evaluación, con retroalimentación y reintentos',
             '[{"documento":"Especificación v2 (propuesta del equipo)","ubicacion":"docs/academico/prompt_maestro_confianza_v2.md §4","verificado":false}]'::jsonb, 'publicado')
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES ('F-TEC-04', 'Fundamentos del servicio público', 'fundamentos', 'tecnica', 'TEC-06', ARRAY['TEC-02','TEC-03']::text[], 'gamificada',
             ARRAY['virtual_asincronica']::text[], 'gamificacion_casos', 0, 'Derechos, principios, protocolos, peticiones y protección de datos.',
             NULL, '80 % en la evaluación, con retroalimentación y reintentos',
             '[{"documento":"Especificación v2 (propuesta del equipo)","ubicacion":"docs/academico/prompt_maestro_confianza_v2.md §4","verificado":false}]'::jsonb, 'publicado')
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES ('F-EST-01', 'Cada ciudadano es diferente', 'fundamentos', 'estrategica', 'EST-01', ARRAY[]::text[], 'gamificada',
             ARRAY['virtual_asincronica']::text[], 'gamificacion_casos', 0, 'Atención diferencial, accesibilidad, género, diversidad e interseccionalidad.',
             NULL, '80 % en la evaluación, con retroalimentación y reintentos',
             '[{"documento":"Especificación v2 (propuesta del equipo)","ubicacion":"docs/academico/prompt_maestro_confianza_v2.md §4","verificado":false}]'::jsonb, 'publicado')
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES ('F-EST-02', 'Cada situación requiere una respuesta', 'fundamentos', 'estrategica', 'EST-02', ARRAY['EST-03']::text[], 'gamificada',
             ARRAY['virtual_asincronica']::text[], 'gamificacion_casos', 0, 'Conflictos, crisis, imprevistos, protocolos y límites.',
             NULL, '80 % en la evaluación, con retroalimentación y reintentos',
             '[{"documento":"Especificación v2 (propuesta del equipo)","ubicacion":"docs/academico/prompt_maestro_confianza_v2.md §4","verificado":false}]'::jsonb, 'publicado')
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES ('F-EST-03', 'Cada encuentro construye confianza', 'fundamentos', 'estrategica', 'EST-04', ARRAY['EST-07','EST-01','EST-03']::text[], 'gamificada',
             ARRAY['virtual_asincronica']::text[], 'gamificacion_casos', 0, 'Vocación, adaptación al canal, expectativas, articulación y soluciones.',
             NULL, '80 % en la evaluación, con retroalimentación y reintentos',
             '[{"documento":"Especificación v2 (propuesta del equipo)","ubicacion":"docs/academico/prompt_maestro_confianza_v2.md §4","verificado":false}]'::jsonb, 'publicado')
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES ('F-SOC-01', 'Cuidarme para cuidar', 'fundamentos', 'socioemocional', 'SOC-01', ARRAY['SOC-02','SOC-03']::text[], 'taller',
             ARRAY['presencial']::text[], 'taller_experiencial', 0, 'Autoconocimiento, detonantes, regulación, autocuidado y plan personal. Taller presencial de 90 minutos.',
             90, 'Asistencia verificada y práctica satisfactoria con rúbrica aprobada por EHS',
             '[{"documento":"Especificación v2 (propuesta del equipo)","ubicacion":"docs/academico/prompt_maestro_confianza_v2.md §4","verificado":false}]'::jsonb, 'publicado')
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES ('F-SOC-02', 'Conectar para cuidar', 'fundamentos', 'socioemocional', 'SOC-04', ARRAY['SOC-05','SOC-06']::text[], 'taller',
             ARRAY['presencial']::text[], 'taller_experiencial', 0, 'Empatía, escucha, comunicación asertiva, contención, juego de roles y límites. Taller presencial de 90 minutos.',
             90, 'Asistencia verificada y práctica satisfactoria con rúbrica aprobada por EHS',
             '[{"documento":"Especificación v2 (propuesta del equipo)","ubicacion":"docs/academico/prompt_maestro_confianza_v2.md §4","verificado":false}]'::jsonb, 'publicado')
     ON CONFLICT (id) DO NOTHING;
-- Catálogo complementario SINTÉTICO de prueba (38 cursos + 2 experiencias inspiradoras)
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-01-1', 'Conectando la oferta distrital', 'cultivando', 'tecnica', 'TEC-01', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-01-2', 'Conectando la oferta distrital — práctica aplicada', 'cultivando', 'tecnica', 'TEC-01', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-02-1', 'Rutas de atención accesibles', 'cultivando', 'tecnica', 'TEC-02', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-02-2', 'Rutas de atención accesibles — práctica aplicada', 'cultivando', 'tecnica', 'TEC-02', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-03-1', 'Bogotá Te Escucha: gestión de peticiones', 'cultivando', 'tecnica', 'TEC-03', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-03-2', 'Bogotá Te Escucha: gestión de peticiones — práctica aplicada', 'cultivando', 'tecnica', 'TEC-03', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-04-1', 'El poder del lenguaje claro', 'cultivando', 'tecnica', 'TEC-04', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-04-2', 'El poder del lenguaje claro — práctica aplicada', 'cultivando', 'tecnica', 'TEC-04', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-05-1', 'Herramientas digitales para orientar mejor', 'cultivando', 'tecnica', 'TEC-05', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-05-2', 'Herramientas digitales para orientar mejor — práctica aplicada', 'cultivando', 'tecnica', 'TEC-05', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-06-1', 'Políticas públicas en acción', 'cultivando', 'tecnica', 'TEC-06', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-TEC-06-2', 'Políticas públicas en acción — práctica aplicada', 'cultivando', 'tecnica', 'TEC-06', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-01-1', 'Reconociendo mis detonantes emocionales', 'cultivando', 'socioemocional', 'SOC-01', 'taller',
             ARRAY['presencial']::text[],
             'taller_experiencial', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-01-2', 'Reconociendo mis detonantes emocionales — práctica aplicada', 'cultivando', 'socioemocional', 'SOC-01', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-02-1', 'Mantener la calma bajo presión', 'cultivando', 'socioemocional', 'SOC-02', 'taller',
             ARRAY['presencial']::text[],
             'taller_experiencial', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-02-2', 'Mantener la calma bajo presión — práctica aplicada', 'cultivando', 'socioemocional', 'SOC-02', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-03-1', 'Bienestar en jornadas de alta demanda', 'cultivando', 'socioemocional', 'SOC-03', 'taller',
             ARRAY['presencial']::text[],
             'taller_experiencial', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-03-2', 'Bienestar en jornadas de alta demanda — práctica aplicada', 'cultivando', 'socioemocional', 'SOC-03', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-04-1', 'Escuchar para comprender', 'cultivando', 'socioemocional', 'SOC-04', 'taller',
             ARRAY['presencial']::text[],
             'taller_experiencial', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-04-2', 'Escuchar para comprender — práctica aplicada', 'cultivando', 'socioemocional', 'SOC-04', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-05-1', 'Conversaciones difíciles y comunicación asertiva', 'cultivando', 'socioemocional', 'SOC-05', 'taller',
             ARRAY['presencial']::text[],
             'taller_experiencial', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-05-2', 'Conversaciones difíciles y comunicación asertiva — práctica aplicada', 'cultivando', 'socioemocional', 'SOC-05', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-06-1', 'Acompañar sin sobrepasar mis límites', 'cultivando', 'socioemocional', 'SOC-06', 'taller',
             ARRAY['presencial']::text[],
             'taller_experiencial', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-SOC-06-2', 'Acompañar sin sobrepasar mis límites — práctica aplicada', 'cultivando', 'socioemocional', 'SOC-06', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-01-1', 'Diversidad en la experiencia de servicio', 'cultivando', 'estrategica', 'EST-01', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-01-2', 'Diversidad en la experiencia de servicio — práctica aplicada', 'cultivando', 'estrategica', 'EST-01', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-02-1', 'Mediación y resolución de conflictos', 'cultivando', 'estrategica', 'EST-02', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-02-2', 'Mediación y resolución de conflictos — práctica aplicada', 'cultivando', 'estrategica', 'EST-02', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-03-1', 'Preparados para lo inesperado', 'cultivando', 'estrategica', 'EST-03', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-03-2', 'Preparados para lo inesperado — práctica aplicada', 'cultivando', 'estrategica', 'EST-03', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-04-1', 'Liderar desde la vocación de servicio', 'cultivando', 'estrategica', 'EST-04', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-04-2', 'Liderar desde la vocación de servicio — práctica aplicada', 'cultivando', 'estrategica', 'EST-04', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-05-1', 'Innovar en la experiencia ciudadana', 'cultivando', 'estrategica', 'EST-05', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-05-2', 'Innovar en la experiencia ciudadana — práctica aplicada', 'cultivando', 'estrategica', 'EST-05', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-06-1', 'Del feedback a la acción', 'cultivando', 'estrategica', 'EST-06', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-06-2', 'Del feedback a la acción — práctica aplicada', 'cultivando', 'estrategica', 'EST-06', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-07-1', 'Construyendo confianza en territorio', 'cultivando', 'estrategica', 'EST-07', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('C-EST-07-2', 'Construyendo confianza en territorio — práctica aplicada', 'cultivando', 'estrategica', 'EST-07', 'gamificada',
             ARRAY['virtual_asincronica']::text[],
             'gamificacion_casos', 2, false,
             'Aprobar los escenarios del curso', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('I-01', 'Voces Expertas: servir con propósito', 'miercoles', NULL, NULL, 'voz_experta',
             ARRAY['presencial','virtual_sincronica']::text[],
             'historias', 1, true,
             'Reflexión evaluable después de la experiencia', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES ('I-02', 'Historias que Inspiran: el impacto de un servidor', 'miercoles', NULL, NULL, 'historia',
             ARRAY['presencial','virtual_sincronica']::text[],
             'historias', 1, true,
             'Reflexión evaluable después de la experiencia', '[{"documento":"Catálogo sintético de prueba (JSON v2)","ubicacion":"fixture_catalog","verificado":false}]'::jsonb,
             'publicado', true)
     ON CONFLICT (id) DO NOTHING;
-- Versión del diagnóstico (activa)
INSERT INTO academico.diagnostico_version (id, banco, activa, nota) VALUES ('2.0-propuesta', '{"version":"2.0-propuesta","families":{"TEC-01":"Oferta distrital y competencias institucionales","TEC-02":"Canales, rutas y protocolos generales","TEC-03":"Gestión de peticiones","TEC-04":"Lenguaje claro y accesibilidad","TEC-05":"Herramientas digitales","TEC-06":"Gestión pública y normatividad","SOC-01":"Autoconocimiento","SOC-02":"Autorregulación y estrés","SOC-03":"Autocuidado y bienestar","SOC-04":"Empatía y escucha activa","SOC-05":"Comunicación interpersonal","SOC-06":"Contención emocional y PAP","EST-01":"Atención diferencial e inclusión","EST-02":"Conflictos","EST-03":"Situaciones imprevistas","EST-04":"Liderazgo y vocación","EST-05":"Innovación y diseño de experiencias","EST-06":"Seguimiento y evaluación","EST-07":"Atención territorial y articulación"},"questions":[{"id":"Q01","family":"TEC-01","text":"Un ciudadano pregunta por la suspensión del agua, fuera de las competencias de tu entidad. ¿Cómo actúas?","options":[{"id":"A","text":"Explico que no corresponde y termino la atención.","points":0},{"id":"B","text":"Identifico la entidad competente, verifico un canal oficial y explico cómo acceder.","points":3},{"id":"C","text":"Lo remito al Acueducto sin verificar el canal.","points":2},{"id":"D","text":"Le sugiero buscar en internet.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R01","text":"Puedo identificar la entidad competente ante una necesidad ciudadana."},"source":"CI 4, 32–33; TC 3"},{"id":"Q02","family":"TEC-02","text":"Una ciudadana necesita un trámite pero tiene dificultades para usar internet. ¿Qué haces?","options":[{"id":"A","text":"Entrego el enlace y sugiero pedir ayuda a un familiar.","points":1},{"id":"B","text":"Insisto en que debe hacerlo por internet.","points":0},{"id":"C","text":"Verifico canales y explico una alternativa accesible.","points":3},{"id":"D","text":"Indico un punto presencial sin verificar el trámite.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R02","text":"Puedo orientar hacia un canal adecuado y accesible."},"source":"TC 7; Manual II"},{"id":"Q03","family":"TEC-03","text":"Un ciudadano expresa verbalmente una inconformidad y solicita respuesta formal. ¿Qué haces?","options":[{"id":"A","text":"Explico radicación y seguimiento y aplico el procedimiento de mi rol.","points":3},{"id":"B","text":"Exijo que vuelva con una carta escrita.","points":0},{"id":"C","text":"Indico dónde presentar la petición sin explicar seguimiento.","points":2},{"id":"D","text":"Respondo verbalmente y cierro el asunto.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R03","text":"Sé orientar para presentar y seguir una petición."},"source":"CI 2–3, 22; TC 9"},{"id":"Q04","family":"TEC-04","text":"Una persona no entiende una explicación técnica. ¿Qué haces?","options":[{"id":"A","text":"Repito más lentamente.","points":1},{"id":"B","text":"Reformulo con palabras sencillas y verifico comprensión.","points":3},{"id":"C","text":"Sustituyo algunos términos técnicos.","points":2},{"id":"D","text":"Entrego el documento para que lo lea sola.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R04","text":"Puedo explicar información compleja de forma comprensible."},"source":"CI 6,10,12,28; TC 8"},{"id":"Q05","family":"TEC-05","text":"Necesitas verificar requisitos actualizados de un servicio desconocido. ¿Qué recurso usas?","options":[{"id":"A","text":"La primera respuesta de internet.","points":1},{"id":"B","text":"Lo que recuerdo de una capacitación.","points":0},{"id":"C","text":"Una consulta informal a un compañero.","points":2},{"id":"D","text":"Una fuente institucional vigente, verificando fecha y contrastando si es necesario.","points":3},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R05","text":"Sé encontrar información institucional actualizada con herramientas digitales."},"source":"CI 32; TC 3"},{"id":"Q06","family":"TEC-06","text":"Una persona solicita una excepción que no sabes si está permitida. ¿Qué haces?","options":[{"id":"A","text":"Hago la excepción sin verificar.","points":0},{"id":"B","text":"Rechazo inmediatamente.","points":1},{"id":"C","text":"Consulto lineamientos y busco una alternativa legítima.","points":3},{"id":"D","text":"Explico la regla general y remito sin explorar alternativas.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R06","text":"Comprendo los lineamientos y responsabilidades aplicables a mi trabajo."},"source":"CI 3,34; TC 7"},{"id":"Q07","family":"SOC-01","text":"Tras varias interacciones difíciles notas que respondes con tono cortante. ¿Qué haces?","options":[{"id":"A","text":"Identifico emoción y detonante y ajusto mi actuación.","points":3},{"id":"B","text":"Sigo atendiendo porque todos tenemos días difíciles.","points":1},{"id":"C","text":"Reconozco mi molestia sin examinar su efecto.","points":2},{"id":"D","text":"Atribuyo el problema exclusivamente a los ciudadanos.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R07","text":"Reconozco mis emociones y su influencia en mi atención."},"source":"CI 16,23,29; TC 20"},{"id":"Q08","family":"SOC-02","text":"Hay una fila extensa y empiezas a sentirte desbordado. ¿Qué haces?","options":[{"id":"A","text":"Acelero aunque disminuya la calidad.","points":1},{"id":"B","text":"Reconozco la sobrecarga, uso una estrategia breve de regulación y solicito apoyo si hace falta.","points":3},{"id":"C","text":"Intento mantener la calma y sigo al mismo ritmo.","points":2},{"id":"D","text":"Descargo mi frustración con la siguiente persona.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R08","text":"Puedo regular mis emociones en situaciones de presión."},"source":"CI 23,29; TC 20–21"},{"id":"Q09","family":"SOC-03","text":"Durante semanas terminas la jornada emocionalmente agotado. ¿Qué estrategia eliges?","options":[{"id":"A","text":"Espero las vacaciones.","points":1},{"id":"B","text":"Ignoro el agotamiento como inevitable.","points":0},{"id":"C","text":"Intento descansar mejor en casa.","points":2},{"id":"D","text":"Reviso hábitos, incorporo pausas y límites y busco apoyo institucional si persiste.","points":3},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R09","text":"Incorporo autocuidado y reconozco cuándo necesito apoyo."},"source":"CI 21,23,29; TC 23"},{"id":"Q10","family":"SOC-04","text":"Una ciudadana relata una situación compleja y repite detalles. ¿Cómo respondes?","options":[{"id":"A","text":"Escucho, reformulo y confirmo su necesidad principal.","points":3},{"id":"B","text":"Escucho hasta el final y explico el procedimiento.","points":2},{"id":"C","text":"Interrumpo frecuentemente para obtener datos.","points":1},{"id":"D","text":"Le digo que los detalles no importan.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R10","text":"Escucho activamente y comprendo necesidades de otras personas."},"source":"CI 16,29; TC 30"},{"id":"Q11","family":"SOC-05","text":"Un ciudadano insiste en una respuesta inmediata que no puedes proporcionar. ¿Qué dices?","options":[{"id":"A","text":"Ya le dije que debe esperar.","points":0},{"id":"B","text":"Entiendo su necesidad; permítame verificar para orientarlo correctamente.","points":3},{"id":"C","text":"No tengo esa información; voy a consultar.","points":2},{"id":"D","text":"Probablemente no se puede resolver hoy.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R11","text":"Puedo comunicar límites y desacuerdos respetuosamente."},"source":"CI 16,28–29"},{"id":"Q12","family":"SOC-06","text":"Una persona llora y manifiesta sentirse desbordada durante la atención. ¿Qué haces?","options":[{"id":"A","text":"Le digo que se calme para continuar.","points":0},{"id":"B","text":"Le aseguro que todo estará bien.","points":1},{"id":"C","text":"Doy espacio, escucho sin presionar, identifico necesidades inmediatas y activo apoyo especializado si corresponde.","points":3},{"id":"D","text":"Pauso la atención y ofrezco un momento para recuperarse.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R12","text":"Sé acompañar a una persona desbordada respetando los límites de mi rol."},"source":"CI 23; TC 22; Manual III"},{"id":"Q13","family":"EST-01","text":"Una persona con discapacidad llega con alguien que la apoya. ¿Cómo atiendes?","options":[{"id":"A","text":"Dirijo todo al acompañante.","points":0},{"id":"B","text":"Me dirijo a la persona, consulto sus preferencias y adapto la atención.","points":3},{"id":"C","text":"Atiendo a la persona y recurro al acompañante ante dificultades.","points":2},{"id":"D","text":"Uso el procedimiento habitual sin ajustes.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R13","text":"Puedo adaptar la atención a distintas necesidades."},"source":"CI 8,19,27,31,35–38; Manual III"},{"id":"Q14","family":"EST-02","text":"Un ciudadano eleva la voz por un problema que no puedes resolver directamente. ¿Qué haces?","options":[{"id":"A","text":"Elevo el tono.","points":0},{"id":"B","text":"Repito que no es mi responsabilidad.","points":1},{"id":"C","text":"Mantengo respeto, reconozco la inconformidad, explico límites y busco alternativas seguras o apoyo.","points":3},{"id":"D","text":"Mantengo calma y repito el procedimiento.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R14","text":"Puedo manejar conflictos e inconformidades."},"source":"CI 20; TC 32"},{"id":"Q15","family":"EST-03","text":"El sistema deja de funcionar mientras esperan varias personas. ¿Cómo actúas?","options":[{"id":"A","text":"Informo, activo el protocolo y comunico alternativas verificadas.","points":3},{"id":"B","text":"Sigo intentando sin informar.","points":1},{"id":"C","text":"Informo la falla y solicito apoyo.","points":2},{"id":"D","text":"Prometo que funcionará pronto sin confirmación.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R15","text":"Sé activar protocolos ante situaciones imprevistas."},"source":"CI 24; Manual III"},{"id":"Q16","family":"EST-04","text":"Un compañero tiene dificultades recurrentes para orientar. ¿Qué haces?","options":[{"id":"A","text":"Lo critico frente a otros.","points":0},{"id":"B","text":"Comparto una herramienta útil y promuevo intercambio respetuoso.","points":3},{"id":"C","text":"Resuelvo dudas cuando me pide ayuda.","points":2},{"id":"D","text":"Considero que solo su jefe debe ayudar.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R16","text":"Puedo contribuir a buenas prácticas entre compañeros."},"source":"CI 13,15,25; TC 10"},{"id":"Q17","family":"EST-05","text":"Muchos ciudadanos llegan sin documentos necesarios. ¿Qué propones?","options":[{"id":"A","text":"Repetir instrucciones más veces.","points":1},{"id":"B","text":"Asumir que no leen.","points":0},{"id":"C","text":"Investigar la confusión, probar una mejora y evaluar resultados.","points":3},{"id":"D","text":"Proponer un cartel más claro.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R17","text":"Puedo identificar problemas y proponer mejoras de experiencia."},"source":"CI 11,26; AC 14"},{"id":"Q18","family":"EST-06","text":"Varias evaluaciones señalan que tus explicaciones son difíciles de entender. ¿Qué haces?","options":[{"id":"A","text":"Identifico patrones, ajusto la comunicación y observo resultados posteriores.","points":3},{"id":"B","text":"Reviso el promedio sin cambiar nada.","points":1},{"id":"C","text":"Descarto los comentarios.","points":0},{"id":"D","text":"Intento mejorar a partir de algunos comentarios.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R18","text":"Uso retroalimentación para mejorar mi actuación."},"source":"CI 5,26; AC 15"},{"id":"Q19","family":"EST-07","text":"Una necesidad territorial requiere varias entidades. ¿Cómo procedes?","options":[{"id":"A","text":"Atiendo únicamente lo de mi cargo.","points":1},{"id":"B","text":"Prometo resolver todo aunque no pueda.","points":0},{"id":"C","text":"Registro y remito a otra entidad.","points":2},{"id":"D","text":"Comprendo el contexto, identifico actores y coordino u oriento según mi rol.","points":3},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R19","text":"Puedo comprender necesidades territoriales y articular actores según mi rol."},"source":"CI 7,16,21; AC 11–13"}],"reflection_options":[{"id":"0","text":"Necesito aprender a hacerlo","points":0},{"id":"1","text":"Puedo hacerlo con bastante apoyo","points":1},{"id":"2","text":"Puedo hacerlo aunque tengo dificultades","points":2},{"id":"3","text":"Puedo hacerlo con autonomía","points":3},{"id":"4","text":"Puedo hacerlo con autonomía y orientar a otros","points":4},{"id":"NA","text":"No he enfrentado esta situación / No aplica","points":null}],"motivation_questions":["Encuentro sentido en mi trabajo al servicio de la ciudadanía","Siento entusiasmo por mejorar la manera en que atiendo a las personas","Reconozco el impacto positivo que mi trabajo puede tener","Me interesa conocer experiencias y buenas prácticas de otros servidores","Encuentro razones que me motivan a continuar desarrollándome como servidor público"],"motivation_options":[{"id":"0","text":"Totalmente en desacuerdo","points":0},{"id":"1","text":"En desacuerdo","points":1},{"id":"2","text":"Ni de acuerdo ni en desacuerdo","points":2},{"id":"3","text":"De acuerdo","points":3},{"id":"4","text":"Totalmente de acuerdo","points":4},{"id":"NA","text":"Prefiero no responder","points":null}],"role_mapping":{"orientador":["TEC-01","TEC-02","TEC-04","SOC-04","SOC-05","EST-01","EST-02"],"territorial":["TEC-01","TEC-02","SOC-02","SOC-03","SOC-04","SOC-05","EST-01","EST-02","EST-03","EST-07"],"telefonico":["TEC-01","TEC-02","TEC-03","TEC-04","TEC-05","SOC-02","SOC-04","SOC-05","EST-02","EST-03"],"digital":["TEC-02","TEC-03","TEC-04","TEC-05","SOC-05","EST-01","EST-03"],"lider":["SOC-03","SOC-04","SOC-05","EST-04","EST-05","EST-06","EST-07"]}}'::jsonb, true, 'Textos operativos, no preguntas oficiales. Validar con EHS y piloto.') ON CONFLICT (id) DO UPDATE SET banco = EXCLUDED.banco;
COMMIT;

-- ==================== db/011_p2_insumos.sql ====================
-- P2 · Trazabilidad con los documentos del equipo EHS.
-- insumo_ehs: las 4 hojas de "Diagnóstico y cronograma de Entrenamiento 2026.xlsx" tal como vienen (hoja + fila de Excel).
--   La carga la hace etl/cargar_insumos_ehs.py desde data/raw/ (el archivo no se sube al repo).
-- insumo_familia: correspondencia fila → familia. Es una PROPUESTA revisada por tema; la valida el equipo EHS.
CREATE TABLE IF NOT EXISTS academico.insumo_ehs (
  hoja       text NOT NULL CHECK (hoja IN ('CI','TC','AC','ME')),  -- CONSOLIDADO DE INSUMOS, TEMATICAS POR CICLO, AGENDAMIENTO POR CICLOS, MATRIZ PARA EJE TEMÁTICO 2026
  fila       int  NOT NULL,                                        -- número de fila en Excel
  celdas     jsonb NOT NULL,                                       -- {encabezado: valor} con el texto original
  archivo    text NOT NULL,
  cargado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (hoja, fila)
);

CREATE TABLE IF NOT EXISTS academico.insumo_familia (
  hoja       text NOT NULL,
  fila       int  NOT NULL,
  familia_id text REFERENCES academico.familia(id),   -- NULL = etiqueta transversal (inspiración)
  etiqueta   text,                                    -- 'inspiracion' cuando no es familia
  origen     text NOT NULL,                           -- 'especificacion_v2' | 'pregunta_diagnostico'
  revision   text NOT NULL CHECK (revision IN ('coherente','parcial','no_coincide')),
  nota       text,
  validado_ehs boolean NOT NULL DEFAULT false,
  UNIQUE (hoja, fila, familia_id, etiqueta)
);

-- ==================== db/seed/004_insumo_familia.sql ====================
-- Correspondencia filas del Excel EHS 2026 → familias. Revisión por tema hecha contra el archivo original (dic 2026).
-- Propuesta: validado_ehs = false hasta que el equipo EHS la confirme. Idempotente.
INSERT INTO academico.insumo_familia (hoja, fila, familia_id, etiqueta, origen, revision, nota) VALUES
  ('CI',  4, 'TEC-01', NULL, 'especificacion_v2', 'coherente', 'Competencias institucionales de las entidades'),
  ('CI', 32, 'TEC-01', NULL, 'especificacion_v2', 'coherente', 'Herramientas de búsqueda de la oferta'),
  ('CI', 33, 'TEC-01', NULL, 'especificacion_v2', 'coherente', 'Competencias de las entidades distritales'),
  ('CI',  9, 'TEC-01', NULL, 'pregunta_diagnostico', 'parcial', 'Socialización de servicios y entidades en los puntos'),
  ('CI', 32, 'TEC-05', NULL, 'pregunta_diagnostico', 'coherente', 'Herramientas de búsqueda (digitales)'),
  ('CI',  2, 'TEC-03', NULL, 'especificacion_v2', 'coherente', 'Sistema Bogotá Te Escucha'),
  ('CI',  3, 'TEC-03', NULL, 'especificacion_v2', 'coherente', 'Gestión de peticiones: normatividad, tipos, tiempos'),
  ('CI', 22, 'TEC-03', NULL, 'especificacion_v2', 'coherente', 'Peticiones con lenguaje claro'),
  ('CI',  6, 'TEC-04', NULL, 'especificacion_v2', 'coherente', 'Lenguaje claro en medios digitales'),
  ('CI', 10, 'TEC-04', NULL, 'especificacion_v2', 'coherente', 'Módulo de lenguaje claro'),
  ('CI', 12, 'TEC-04', NULL, 'especificacion_v2', 'coherente', 'Accesibilidad (adaptación de contenidos)'),
  ('CI', 28, 'TEC-04', NULL, 'especificacion_v2', 'coherente', 'Lenguaje no verbal, lengua de señas'),
  ('CI', 34, 'TEC-06', NULL, 'pregunta_diagnostico', 'coherente', 'Políticas públicas distritales'),
  ('CI', 16, 'SOC-01', NULL, 'pregunta_diagnostico', 'coherente', 'Módulo territorio, tema 1: autoconciencia'),
  ('CI', 23, 'SOC-02', NULL, 'especificacion_v2', 'coherente', 'Nuestras emociones en el servicio'),
  ('CI', 23, 'SOC-03', NULL, 'especificacion_v2', 'coherente', 'Autocuidado'),
  ('CI', 23, 'SOC-06', NULL, 'especificacion_v2', 'coherente', 'Primeros auxilios psicológicos y contención'),
  ('CI', 29, 'SOC-01', NULL, 'especificacion_v2', 'coherente', 'Inteligencia emocional'),
  ('CI', 29, 'SOC-02', NULL, 'especificacion_v2', 'coherente', 'Paciencia en situaciones de alta presión'),
  ('CI', 29, 'SOC-04', NULL, 'especificacion_v2', 'parcial', 'Menciona mejorar la empatía'),
  ('CI', 16, 'SOC-04', NULL, 'pregunta_diagnostico', 'coherente', 'Módulo territorio, tema 2: comprensión del otro'),
  ('CI', 16, 'SOC-05', NULL, 'pregunta_diagnostico', 'coherente', 'Módulo territorio, tema 3: relacionamiento'),
  ('CI', 28, 'SOC-05', NULL, 'pregunta_diagnostico', 'parcial', 'Comunicación no verbal'),
  ('CI',  8, 'EST-01', NULL, 'pregunta_diagnostico', 'coherente', 'Aliados: enfoque de género (Sec. Mujer) y migrantes (OIM)'),
  ('CI', 19, 'EST-01', NULL, 'especificacion_v2', 'coherente', 'Protocolos a grupos poblacionales diferenciales'),
  ('CI', 27, 'EST-01', NULL, 'especificacion_v2', 'coherente', 'Enfoque diferencial'),
  ('CI', 31, 'EST-01', NULL, 'especificacion_v2', 'coherente', 'Migrantes y reincorporación'),
  ('CI', 35, 'EST-01', NULL, 'especificacion_v2', 'coherente', 'Protocolos con enfoque LGBTIQ'),
  ('CI', 36, 'EST-01', NULL, 'especificacion_v2', 'coherente', 'Protocolos con enfoque persona mayor'),
  ('CI', 37, 'EST-01', NULL, 'especificacion_v2', 'coherente', 'Protocolos con enfoque de género'),
  ('CI', 38, 'EST-01', NULL, 'especificacion_v2', 'coherente', 'Protocolos para población con discapacidad'),
  ('CI', 20, 'EST-02', NULL, 'especificacion_v2', 'coherente', 'Personas agresivas, resolución de conflictos'),
  ('CI', 24, 'EST-03', NULL, 'especificacion_v2', 'coherente', 'Protocolos en situaciones imprevistas'),
  ('CI', 25, 'EST-04', NULL, 'especificacion_v2', 'coherente', 'Liderazgo y vocación (IKIGAI)'),
  ('CI', 13, 'EST-04', NULL, 'pregunta_diagnostico', 'parcial', 'Servidor polivalente; la fila trata sobre todo de socializar el Manual'),
  ('CI', 15, 'EST-04', NULL, 'pregunta_diagnostico', 'parcial', 'Sensibilización a informadores'),
  ('CI', 11, 'EST-05', NULL, 'pregunta_diagnostico', 'coherente', 'Expertos del servicio: innovación'),
  ('CI', 26, 'EST-05', NULL, 'especificacion_v2', 'coherente', 'Bootcamp de experiencia de usuario'),
  ('CI',  5, 'EST-06', NULL, 'especificacion_v2', 'coherente', 'Modelo de seguimiento, acompañamiento y evaluación'),
  ('CI', 26, 'EST-06', NULL, 'pregunta_diagnostico', 'parcial', 'Medir experiencia de usuario'),
  ('CI',  7, 'EST-07', NULL, 'pregunta_diagnostico', 'coherente', 'CADES con vocación: articulación'),
  ('CI', 16, 'EST-07', NULL, 'especificacion_v2', 'coherente', 'Módulo de atención integral en territorio'),
  ('CI', 21, 'EST-07', NULL, 'especificacion_v2', 'coherente', 'PreFerias y Ferias a tu Servicio'),
  ('CI', 30, NULL, 'inspiracion', 'especificacion_v2', 'coherente', 'Experiencias exitosas en Latinoamérica'),
  ('AC', 14, 'EST-05', NULL, 'especificacion_v2', 'coherente', 'Comunidad de práctica: innovación y diseño experimental'),
  ('AC', 15, 'EST-06', NULL, 'especificacion_v2', 'coherente', 'Modelo de seguimiento (socialización)'),
  ('AC', 11, 'EST-07', NULL, 'especificacion_v2', 'coherente', 'PreFerias a entidades'),
  ('AC', 12, 'EST-07', NULL, 'especificacion_v2', 'coherente', 'PreFerias a gestores territoriales'),
  ('AC', 13, 'EST-07', NULL, 'especificacion_v2', 'coherente', 'Ferias a tu Servicio'),
  ('TC',  7, 'TEC-06', NULL, 'pregunta_diagnostico', 'coherente', 'Protocolos de servicio (Manual v3): lineamientos aplicables'),
  ('TC', 20, 'SOC-01', NULL, 'pregunta_diagnostico', 'coherente', 'Reconocimiento y manejo de emociones'),
  ('TC', 20, 'SOC-02', NULL, 'pregunta_diagnostico', 'coherente', 'Reconocimiento y manejo de emociones'),
  ('TC', 21, 'SOC-02', NULL, 'pregunta_diagnostico', 'coherente', 'Incertidumbre y alta demanda'),
  ('TC', 22, 'SOC-06', NULL, 'pregunta_diagnostico', 'coherente', 'Primeros auxilios psicológicos'),
  ('TC', 23, 'SOC-03', NULL, 'pregunta_diagnostico', 'coherente', 'Autocuidado'),
  ('TC', 30, 'SOC-04', NULL, 'pregunta_diagnostico', 'coherente', 'Escucha activa'),
  ('TC', 32, 'EST-02', NULL, 'pregunta_diagnostico', 'coherente', 'Manejo de conflictos'),
  ('TC',  3, 'TEC-01', NULL, 'pregunta_diagnostico', 'coherente', 'Conociendo la oferta distrital'),
  ('TC',  3, 'TEC-05', NULL, 'pregunta_diagnostico', 'coherente', 'Herramientas tecnológicas para consultar la oferta (ciclo 2)'),
  ('TC',  7, 'TEC-02', NULL, 'pregunta_diagnostico', 'coherente', 'Protocolos de servicio (Manual v3)'),
  ('TC',  8, 'TEC-04', NULL, 'pregunta_diagnostico', 'coherente', 'Lenguaje claro'),
  ('TC',  9, 'TEC-03', NULL, 'pregunta_diagnostico', 'coherente', 'Gestión de peticiones'),
  ('TC', 10, 'EST-04', NULL, 'pregunta_diagnostico', 'coherente', 'Liderazgo en el servicio (ciclo 3)')
ON CONFLICT DO NOTHING;

-- Q06 citaba AC 6 (Equipamiento urbano - POT): se corrigió a TC 7. Borra la correspondencia vieja si ya existía.
DELETE FROM academico.insumo_familia WHERE hoja = 'AC' AND fila = 6 AND familia_id = 'TEC-06';

-- ==================== db/seed/005_habilidades_familias.sql ====================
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

-- ==================== db/012_p2_certificacion_v2.sql ====================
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

-- ==================== scripts/railway/p2_simulacion_academica.sql ====================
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
