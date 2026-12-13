-- Experiencia gamificada (especificación aprobada el 13-dic-2026, decisiones D-01 a D-54).
-- Agrega claves de actuación, lecciones, opciones con matices (0–3), progreso que se guarda en cada
-- decisión y el estado de repaso de cada clave. No borra ni cambia nada de lo que ya existe:
-- los casos de Lucero y la Liga anterior siguen funcionando con es_mejor.
-- Se puede correr varias veces.

-- ---------- Claves de actuación (D-04, D-05) ----------
-- Una conducta observable con su fuente exacta, del tamaño de una viñeta «¿Qué hacer?» del Manual.
CREATE TABLE IF NOT EXISTS academico.clave (
  id               text PRIMARY KEY,                                  -- 'F-TEC-01-K1'
  curso_id         text NOT NULL REFERENCES academico.curso(id),
  familia_id       text NOT NULL REFERENCES academico.familia(id),    -- D-01
  orden            smallint NOT NULL,
  conducta         text NOT NULL,                                     -- «Si no es mi competencia, lo digo y oriento»
  fuente           text NOT NULL,                                     -- sin fuente no se publica (D-49)
  fuente_ubicacion text,                                              -- artículo, capítulo o página
  verificado_en    date NOT NULL,                                     -- se revisa a los 6 meses (D-52)
  UNIQUE (curso_id, orden)
);

-- ---------- Lecciones (D-07) ----------
CREATE TABLE IF NOT EXISTS academico.leccion (
  id        text PRIMARY KEY,                                         -- 'F-TEC-01-U2-L1'
  curso_id  text NOT NULL REFERENCES academico.curso(id),
  unidad    smallint NOT NULL,
  orden     smallint NOT NULL,
  titulo    text NOT NULL,
  objetivo  text NOT NULL,
  minutos   smallint NOT NULL DEFAULT 6 CHECK (minutos BETWEEN 3 AND 10),
  estado    text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','en_revision','publicado','archivado')),
  version   int NOT NULL DEFAULT 1,
  UNIQUE (curso_id, unidad, orden)
);

-- Pasos de una lección, en orden. Los de tipo 'decision' apuntan a un caso con sus opciones.
CREATE TABLE IF NOT EXISTS academico.leccion_paso (
  leccion_id text NOT NULL REFERENCES academico.leccion(id) ON DELETE CASCADE,
  orden      smallint NOT NULL,
  tipo       text NOT NULL CHECK (tipo IN ('inicio','escena','decision','cierre')),
  contenido  jsonb NOT NULL DEFAULT '{}'::jsonb,                      -- textos de la pantalla
  caso_id    bigint REFERENCES core.caso(id),
  CHECK ((tipo = 'decision') = (caso_id IS NOT NULL)),
  PRIMARY KEY (leccion_id, orden)
);

-- ---------- La ficha del caso (D-06, D-26, D-49, D-50) ----------
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS familia_id text REFERENCES academico.familia(id);
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS clave_id   text REFERENCES academico.clave(id);
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS nivel      text CHECK (nivel IN ('reconocer','vivir','potenciar'));
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS plantilla  smallint CHECK (plantilla BETWEEN 1 AND 11);
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS uso        text CHECK (uso IN ('leccion','repaso','evaluacion'));
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS pregunta   text;     -- «¿A quién le corresponde?»
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS verificado_en date;  -- fecha en que se verificó la fuente
ALTER TABLE core.caso ADD COLUMN IF NOT EXISTS version    int NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS caso_clave_idx ON core.caso (clave_id, uso) WHERE estado = 'publicado';

-- Opciones con matices: 3 mejor, 2 razonable, 1 débil, 0 inadecuada (D-28). Las graves se
-- señalan y vuelven primero al repaso, pero no bloquean la aprobación (D-18).
-- Las opciones antiguas quedan con puntaje NULL y se leen con es_mejor.
ALTER TABLE core.caso_opcion ADD COLUMN IF NOT EXISTS puntaje      smallint CHECK (puntaje BETWEEN 0 AND 3);
ALTER TABLE core.caso_opcion ADD COLUMN IF NOT EXISTS es_grave     boolean NOT NULL DEFAULT false;
ALTER TABLE core.caso_opcion ADD COLUMN IF NOT EXISTS consecuencia text;  -- qué le pasa al ciudadano (D-23)

-- Cada intento guarda su puntaje y dónde ocurrió. En las lecciones no cuenta para aprobar (D-08).
ALTER TABLE core.practica_intento ADD COLUMN IF NOT EXISTS puntaje    smallint CHECK (puntaje BETWEEN 0 AND 3);
ALTER TABLE core.practica_intento ADD COLUMN IF NOT EXISTS contexto   text CHECK (contexto IN ('leccion','repaso','practica','evaluacion'));
ALTER TABLE core.practica_intento ADD COLUMN IF NOT EXISTS leccion_id text REFERENCES academico.leccion(id);
CREATE INDEX IF NOT EXISTS practica_intento_persona_idx ON core.practica_intento (persona_id, en);

-- ---------- Progreso: se guarda en cada decisión, sin vidas ni tiempo límite (D-25) ----------
CREATE TABLE IF NOT EXISTS academico.leccion_progreso (
  persona_id    uuid NOT NULL REFERENCES core.persona(id),
  leccion_id    text NOT NULL REFERENCES academico.leccion(id),
  paso_actual   smallint NOT NULL DEFAULT 0,
  iniciada_en   timestamptz NOT NULL DEFAULT now(),
  completada_en timestamptz,
  PRIMARY KEY (persona_id, leccion_id)
);

-- ---------- Repaso de cada clave (D-31 a D-35, D-48) ----------
-- Intervalos 1, 3, 7, 14 y 30 días (hipótesis del piloto): intervalo_idx 0..4.
-- El estado es de la clave, nunca de la persona. El repaso nunca quita lo aprobado.
CREATE TABLE IF NOT EXISTS academico.repaso_clave (
  persona_id     uuid NOT NULL REFERENCES core.persona(id),
  clave_id       text NOT NULL REFERENCES academico.clave(id),
  estado         text NOT NULL DEFAULT 'en_aprendizaje'
                 CHECK (estado IN ('en_aprendizaje','en_consolidacion','afianzada','requiere_refuerzo')),
  intervalo_idx  smallint NOT NULL DEFAULT 0 CHECK (intervalo_idx BETWEEN 0 AND 4),
  proximo        date NOT NULL,
  prioridad      boolean NOT NULL DEFAULT false,   -- eligió una opción grave: vuelve de primera
  ultimo_puntaje smallint CHECK (ultimo_puntaje BETWEEN 0 AND 3),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (persona_id, clave_id)
);
CREATE INDEX IF NOT EXISTS repaso_clave_proximo_idx ON academico.repaso_clave (persona_id, proximo);
