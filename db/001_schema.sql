-- Confía · esquema base (generado desde docs/DATOS.md; mantener sincronizado)
-- Aplicar en orden: 001_schema.sql, 002_vector.sql (opcional, requiere pgvector), 003_analytics.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA core; CREATE SCHEMA staging; CREATE SCHEMA analytics;

-- ============ Catálogos institucionales ============
CREATE TABLE core.entidad (
  id               serial PRIMARY KEY,
  nombre           text NOT NULL,
  sigla            text,
  sector           text,                     -- 'Gestión Pública', 'Hábitat', … (como en las encuestas)
  sigep_code       text UNIQUE,              -- de Croma / SIGEP II
  nit              text,
  planta_sigep_servidores   int,             -- conteo semanal desde Croma (solo el número)
  planta_sigep_contratistas int,
  planta_sigep_as_of        date,
  activa           boolean NOT NULL DEFAULT true
);

CREATE TABLE core.entidad_alias (            -- une los nombres de las distintas fuentes
  alias      text PRIMARY KEY,               -- 'Secretaría General Alcaldía Mayor de Bog'
  entidad_id int NOT NULL REFERENCES core.entidad(id),
  fuente     text NOT NULL                   -- 'encuesta_presencial', 'sigep', 'powerbi', …
);

CREATE TABLE core.punto_atencion (
  id         serial PRIMARY KEY,
  entidad_id int REFERENCES core.entidad(id),  -- NULL para SuperCADE multi-entidad
  nombre     text NOT NULL,                    -- 'SuperCADE Américas'
  subcanal   text NOT NULL,                    -- 'Red CADE', 'Punto propio de esta entidad', 'Línea telefónica', 'Chat', …
  canal      text NOT NULL CHECK (canal IN ('presencial','telefonico','virtual','territorial')),
  localidad  text
);

-- ============ Personas ============
CREATE TABLE core.persona (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  documento_hash   bytea UNIQUE NOT NULL,     -- HMAC-SHA256(tipo+número, clave en Key Vault); nunca en claro
  entra_oid        uuid UNIQUE,               -- id de Entra ID si tiene cuenta M365
  nombre_mostrar   text NOT NULL,
  correo           text,
  celular_e164     text,                      -- para WhatsApp, solo con opt-in
  fecha_inicio_atencion date,                 -- para clasificar nuevo / con experiencia
  creado_en        timestamptz NOT NULL DEFAULT now(),
  anonimizado_en   timestamptz                -- derecho de supresión / inactividad
);

CREATE TABLE core.vinculacion (              -- historial: rotación sin perder trayectoria
  id            bigserial PRIMARY KEY,
  persona_id    uuid NOT NULL REFERENCES core.persona(id),
  entidad_id    int  NOT NULL REFERENCES core.entidad(id),
  punto_id      int  REFERENCES core.punto_atencion(id),
  tipo          text NOT NULL CHECK (tipo IN ('servidor_publico','contratista')),
  canal         text NOT NULL CHECK (canal IN ('presencial','telefonico','virtual','territorial','backoffice')),
  atiende_ciudadania boolean NOT NULL DEFAULT true,  -- base del 10 % para certificar la entidad
  desde         date NOT NULL,
  hasta         date,                                 -- NULL = vigente
  fuente        text NOT NULL                         -- 'nomina_enlace', 'autodeclarado', 'entra'
);
CREATE INDEX ON core.vinculacion (entidad_id) WHERE hasta IS NULL;

CREATE TABLE core.rol_usuario (
  persona_id uuid REFERENCES core.persona(id),
  rol        text CHECK (rol IN ('servidor','enlace_entidad','equipo_central','admin')),
  entidad_id int REFERENCES core.entidad(id),         -- alcance del enlace
  PRIMARY KEY (persona_id, rol, entidad_id)
);

CREATE TABLE core.consentimiento (
  persona_id uuid REFERENCES core.persona(id),
  tipo       text CHECK (tipo IN ('tratamiento_datos','whatsapp','compartir_calificaciones_con_entidad')),
  version    text NOT NULL,
  otorgado   boolean NOT NULL,
  en         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (persona_id, tipo, version)
);

-- ============ Habilidades (Manual v3 + ejes del programa) ============
CREATE TABLE core.habilidad (
  id    serial PRIMARY KEY,
  eje   text NOT NULL CHECK (eje IN ('tecnica','socioemocional','estrategica')),
  nombre text NOT NULL UNIQUE   -- 'Empatía', 'Comunicación efectiva', 'Resolución de conflictos',
                                -- 'Protocolos por canal', 'Atención diferencial', 'Gestión de peticiones',
                                -- 'Lenguaje claro', 'Manejo del estrés', 'Gestión del tiempo', 'Toma de decisiones', …
);

-- ============ Diagnóstico y ruta ============
CREATE TABLE core.diagnostico_pregunta (
  id           serial PRIMARY KEY,
  version      text NOT NULL,                      -- 'v2026-1'
  bloque       text CHECK (bloque IN ('autorreflexion','tecnico','situacional')),
  habilidad_id int REFERENCES core.habilidad(id),
  enunciado    text NOT NULL,
  opciones     jsonb,                              -- [{texto, puntaje}] para técnico/situacional
  canal        text                                -- NULL = todas; o pregunta específica de canal
);

CREATE TABLE core.diagnostico_resultado (
  id            bigserial PRIMARY KEY,
  persona_id    uuid NOT NULL REFERENCES core.persona(id),
  version       text NOT NULL,
  respuestas    jsonb NOT NULL,                    -- {pregunta_id: valor}
  puntajes      jsonb NOT NULL,                    -- {habilidad_id: 0..100}
  puntaje_eje   jsonb NOT NULL,                    -- {tecnica: 62, socioemocional: 48, estrategica: 71}
  insumo_ciudadano jsonb,                          -- promedio de su QR al momento del diagnóstico, si hay
  segmento      text NOT NULL CHECK (segmento IN ('nuevo','con_experiencia')),
  realizado_en  timestamptz NOT NULL DEFAULT now()
);

-- ============ Oferta de formación ============
CREATE TABLE core.curso (                          -- una temática del Plan Anual
  id           serial PRIMARY KEY,
  nombre       text NOT NULL,                      -- 'Simplificación de lenguaje claro'
  tematica     text NOT NULL,                      -- 'Comunicación efectiva y lenguaje claro en el servicio'
  ciclo        smallint CHECK (ciclo IN (1,2,3)),  -- 1 inicial, 2 avanzado, 3 intensivo
  descripcion  text,
  propietario  text NOT NULL DEFAULT 'equipo_central',  -- o 'entidad:<id>' para oferta propia
  cuenta_para_certificacion boolean NOT NULL DEFAULT true
);
CREATE TABLE core.curso_habilidad (
  curso_id int REFERENCES core.curso(id), habilidad_id int REFERENCES core.habilidad(id),
  peso numeric(3,2) NOT NULL DEFAULT 1, PRIMARY KEY (curso_id, habilidad_id)
);

CREATE TABLE core.sesion (
  id            serial PRIMARY KEY,
  curso_id      int NOT NULL REFERENCES core.curso(id),
  modalidad     text NOT NULL CHECK (modalidad IN ('presencial','virtual_sincronica','virtual_asincronica')),
  inicio        timestamptz NOT NULL,
  duracion_min  int,
  entidad_anfitriona_id int REFERENCES core.entidad(id),
  facilitador   text,
  cupo          int,                               -- presencial: mínimo 30
  teams_meeting_id text,                           -- para leer el informe de asistencia
  moodle_course_id int                             -- 2235 para el curso del Aula del Saber
);

CREATE TABLE core.ruta_item (
  persona_id   uuid REFERENCES core.persona(id),
  curso_id     int  REFERENCES core.curso(id),
  orden        smallint NOT NULL,
  motivo       text NOT NULL,                      -- 'brecha:socioemocional', 'base:nuevo', 'calificacion:claridad'
  diagnostico_id bigint REFERENCES core.diagnostico_resultado(id),
  estado       text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','inscrito','completado','descartado')),
  PRIMARY KEY (persona_id, curso_id)
);

CREATE TABLE core.inscripcion (
  sesion_id  int  REFERENCES core.sesion(id),
  persona_id uuid REFERENCES core.persona(id),
  fuente     text NOT NULL DEFAULT 'confia' CHECK (fuente IN ('confia','bookings','enlace')),
  en         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sesion_id, persona_id)
);

CREATE TABLE core.asistencia (
  sesion_id  int  REFERENCES core.sesion(id),
  persona_id uuid REFERENCES core.persona(id),
  fuente     text NOT NULL CHECK (fuente IN ('qr_presencial','teams','moodle','historico_powerbi','manual')),
  minutos    int,                                  -- Teams: tiempo conectado (umbral para que cuente)
  valida     boolean NOT NULL DEFAULT true,
  en         timestamptz NOT NULL,
  PRIMARY KEY (sesion_id, persona_id)
);

CREATE TABLE core.feedback_sesion (                -- QR del take-home flyer
  id         bigserial PRIMARY KEY,
  sesion_id  int NOT NULL REFERENCES core.sesion(id),
  persona_id uuid REFERENCES core.persona(id),     -- NULL si es anónimo
  satisfaccion smallint CHECK (satisfaccion BETWEEN 1 AND 5),
  utilidad     smallint CHECK (utilidad BETWEEN 1 AND 5),
  que_aplicare text,
  que_mejorar  text,
  ia_temas     jsonb,                              -- salida estructurada del ai-service
  en           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE core.prueba_intento (                 -- pruebas de conocimiento
  id         bigserial PRIMARY KEY,
  persona_id uuid REFERENCES core.persona(id),
  curso_id   int REFERENCES core.curso(id),
  momento    text CHECK (momento IN ('pre','post','seguimiento_3m')),
  puntaje    numeric(5,2),
  en         timestamptz NOT NULL
);

CREATE TABLE core.certificacion (
  id          bigserial PRIMARY KEY,
  persona_id  uuid NOT NULL REFERENCES core.persona(id),
  anio        smallint NOT NULL,
  entidad_id  int REFERENCES core.entidad(id),     -- entidad al momento de certificarse
  fecha       date NOT NULL,
  sesiones    int  NOT NULL,                        -- ≥ 3
  codigo_verificacion text UNIQUE NOT NULL,         -- QR del PDF
  pin_reclamado_en timestamptz,
  UNIQUE (persona_id, anio)
);

-- ============ Comunidad y gamificación ============
CREATE TABLE core.compi_pareja (
  id        bigserial PRIMARY KEY,
  persona_a uuid NOT NULL REFERENCES core.persona(id),
  persona_b uuid NOT NULL REFERENCES core.persona(id),
  desde     date NOT NULL, hasta date,
  CHECK (persona_a < persona_b)
);
CREATE TABLE core.compi_actividad (                -- cuenta solo si ambos confirman
  id         bigserial PRIMARY KEY,
  pareja_id  bigint NOT NULL REFERENCES core.compi_pareja(id),
  tipo       text CHECK (tipo IN ('sesion_juntos','almuerzo_de_casos','caso_compartido','reto_semanal')),
  confirmado_a boolean NOT NULL DEFAULT false,
  confirmado_b boolean NOT NULL DEFAULT false,
  fecha      date NOT NULL
);

CREATE TABLE core.caso (
  id            bigserial PRIMARY KEY,
  autor_id      uuid REFERENCES core.persona(id),   -- NULL si lo creó el equipo central
  origen        text NOT NULL CHECK (origen IN ('lucero_chat','equipo','encuesta_ciudadana','variante_ia')),
  entidad_id    int REFERENCES core.entidad(id),    -- NULL = aplica a todo el Distrito
  canal         text,
  poblacion     text,                               -- 'persona mayor', 'persona sorda', 'migrante', …
  titulo        text NOT NULL,
  situacion     text NOT NULL,
  referencia_manual text,                           -- 'Cap. 3 · Protocolo personas con discapacidad auditiva'
  dificultad    smallint CHECK (dificultad BETWEEN 1 AND 3),
  estado        text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','en_revision','publicado','rechazado')),
  revisado_por  uuid REFERENCES core.persona(id),
  creado_en     timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE core.caso_habilidad (caso_id bigint REFERENCES core.caso(id), habilidad_id int REFERENCES core.habilidad(id), PRIMARY KEY (caso_id, habilidad_id));
CREATE TABLE core.caso_opcion (
  id          bigserial PRIMARY KEY,
  caso_id     bigint NOT NULL REFERENCES core.caso(id),
  texto       text NOT NULL,
  es_mejor    boolean NOT NULL,
  explicacion text NOT NULL
);
CREATE TABLE core.practica_intento (
  id         bigserial PRIMARY KEY,
  persona_id uuid NOT NULL REFERENCES core.persona(id),
  caso_id    bigint NOT NULL REFERENCES core.caso(id),
  opcion_id  bigint REFERENCES core.caso_opcion(id),
  acierto    boolean NOT NULL,
  segundos   int,
  en         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE core.flashcard (
  id           serial PRIMARY KEY,
  habilidad_id int REFERENCES core.habilidad(id),
  frente       text NOT NULL, reverso text NOT NULL,
  fisica_codigo text                                 -- número de la carta en el mazo impreso
);
CREATE TABLE core.flashcard_repaso (                -- repaso espaciado (SM-2 simplificado)
  persona_id uuid REFERENCES core.persona(id),
  flashcard_id int REFERENCES core.flashcard(id),
  intervalo_dias int NOT NULL DEFAULT 1,
  proximo    date NOT NULL,
  PRIMARY KEY (persona_id, flashcard_id)
);

-- Libro contable de puntos: nunca se edita un saldo, se suman eventos
CREATE TABLE core.evento_luces (
  id          bigserial PRIMARY KEY,
  persona_id  uuid NOT NULL REFERENCES core.persona(id),
  motivo      text NOT NULL,      -- ver tabla de reglas abajo
  luces       int  NOT NULL,
  referencia  text,               -- 'caso:123', 'sesion:45', 'pareja:9'
  semana_iso  text NOT NULL,      -- '2026-W50' (ligas semanales)
  en          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (persona_id, motivo, referencia)   -- idempotencia: no se gana dos veces lo mismo
);

CREATE TABLE core.liga_semana (
  semana_iso  text,
  liga        text CHECK (liga IN ('bronce','plata','oro','diamante')),
  grupo       int,                -- grupos de ~30 personas, mezclando entidades
  persona_id  uuid REFERENCES core.persona(id),
  luces       int NOT NULL DEFAULT 0,
  resultado   text CHECK (resultado IN ('sube','se_mantiene','baja')),
  PRIMARY KEY (semana_iso, persona_id)
);

-- ============ Voz de la ciudadanía ============
CREATE TABLE core.qr_servidor (
  persona_id uuid PRIMARY KEY REFERENCES core.persona(id),
  token      text UNIQUE NOT NULL,                  -- aleatorio, rotable si se filtra
  activo     boolean NOT NULL DEFAULT true
);

CREATE TABLE core.calificacion_ciudadana (          -- mismas preguntas que las encuestas actuales, para comparar
  id            bigserial PRIMARY KEY,
  persona_id    uuid NOT NULL REFERENCES core.persona(id),
  entidad_id    int  NOT NULL REFERENCES core.entidad(id),   -- vinculación vigente al momento
  punto_id      int  REFERENCES core.punto_atencion(id),
  canal         text NOT NULL,
  trato         smallint CHECK (trato BETWEEN 1 AND 5),
  claridad      smallint CHECK (claridad BETWEEN 1 AND 5),
  tiempo        smallint CHECK (tiempo BETWEEN 1 AND 5),
  resuelto      boolean,
  recomendaria  boolean,
  comentario    text,                                -- texto escrito o transcripción de la voz
  ia_resumen    jsonb,                               -- {sentimiento, atributos, fortalezas, oportunidades}
  demografia    jsonb,                               -- opcional, mismas categorías de las encuestas actuales
  servidor_certificado boolean NOT NULL,             -- foto al momento: ¿tenía certificación vigente?
  en            timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON core.calificacion_ciudadana (persona_id, en);
CREATE INDEX ON core.calificacion_ciudadana (entidad_id, en);

-- ============ Uso, recordación y mensajería ============
CREATE TABLE core.actividad (                      -- base del indicador de uso activo
  id         bigserial PRIMARY KEY,
  persona_id uuid NOT NULL REFERENCES core.persona(id),
  tipo       text NOT NULL,      -- 'login','practica','lucero_chat','flashcard','inscripcion','feedback', 'whatsapp_respuesta'
  canal      text NOT NULL,      -- 'pwa','teams','whatsapp','extension'
  en         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON core.actividad (en, persona_id);

CREATE TABLE core.recordacion_respuesta (           -- encuesta a 3 meses de la sesión
  id          bigserial PRIMARY KEY,
  persona_id  uuid NOT NULL REFERENCES core.persona(id),
  sesion_id   int  NOT NULL REFERENCES core.sesion(id),
  aprendizaje_texto text,                          -- "¿qué recuerdas y has aplicado?"
  identifica_aprendizaje boolean,                  -- clasificado por la IA contra el contenido de la sesión + revisión por muestreo
  aplicado_ejemplo text,
  en          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (persona_id, sesion_id)
);

CREATE TABLE core.mensaje_saliente (
  id         bigserial PRIMARY KEY,
  persona_id uuid REFERENCES core.persona(id),     -- NULL si va a un canal o grupo
  canal      text CHECK (canal IN ('whatsapp','teams','correo','extension')),
  plantilla  text NOT NULL,                        -- 'pausa_grounding','caso_del_dia','recordatorio_sesion','newsletter'
  estado     text NOT NULL,                        -- 'enviado','entregado','leido','fallido'
  costo_usd  numeric(8,4),
  en         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE core.newsletter (
  id          serial PRIMARY KEY,
  semana_iso  text UNIQUE NOT NULL,
  borrador_md text NOT NULL,                       -- generado por IA desde analytics
  aprobado_por uuid REFERENCES core.persona(id),
  publicado_en timestamptz
);

CREATE TABLE core.auditoria (
  id bigserial PRIMARY KEY, actor uuid, accion text, recurso text, en timestamptz DEFAULT now()
);

-- ============ Base de conocimiento de Lucero ============
CREATE TABLE core.manual_fragmento (
  id        serial PRIMARY KEY,
  capitulo  text NOT NULL,            -- 'Cap. 2 · Canal telefónico'
  texto     text NOT NULL
);

-- ============ Staging: encuestas ciudadanas actuales (nivel entidad/punto) ============
CREATE TABLE staging.encuesta_canal_respuesta (
  id             bigserial PRIMARY KEY,
  canal          text NOT NULL CHECK (canal IN ('presencial','telefonico','virtual')),
  inicio_grabado timestamptz UNIQUE,               -- llave natural para no duplicar cargas
  fecha          date NOT NULL,
  subcanal       text,
  punto_nombre   text,
  sector         text,
  entidad_nombre text,                             -- crudo; se resuelve con core.entidad_alias
  tramite        text,
  trato          smallint, claridad smallint, facilidad smallint, pertinencia smallint, tiempo_atencion smallint,
  resuelto       boolean,
  recomendaria   boolean,
  razon_no_resuelto text,
  razon_texto    text,
  observaciones  text,
  sexo text, rango_edad text, etnia text, discapacidad text, localidad text,
  autoriza       boolean,
  archivo_origen text NOT NULL,
  cargado_en     timestamptz NOT NULL DEFAULT now()
);

-- Seguridad por fila (la API fija app.persona_id)
ALTER TABLE core.calificacion_ciudadana ENABLE ROW LEVEL SECURITY;
-- El servidor ve las suyas; el enlace ve las de su entidad solo a través de vistas agregadas (n ≥ 5)
CREATE POLICY propia ON core.calificacion_ciudadana
  USING (persona_id = nullif(current_setting('app.persona_id', true), '')::uuid);
