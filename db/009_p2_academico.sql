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
