# Datos de Confía

Cómo funcionan las bases de datos: de dónde viene cada dato, cómo se guarda, cómo se cruza y qué ve cada usuario.

## 1. Fuentes y hallazgos

Revisamos los insumos del reto el 12 de diciembre de 2026.

| Fuente | Formato | Qué contiene | Uso en Confía |
|---|---|---|---|
| **Encuesta de satisfacción · canal presencial** | xlsx, hoja `Reporte` | **9.908 respuestas**, 1 sep a 11 dic 2026, **50 entidades**, 74 puntos (Red CADE, puntos propios, Ferias, Alcaldías locales), 278 trámites. Escala 1–5 en trato, claridad, pertinencia, tiempo; resuelto sí/no; ¿recomendaría?; demografía; 2.391 observaciones en texto | Línea base de satisfacción por entidad y punto; observaciones → semillas de casos |
| **Encuesta de satisfacción · canal telefónico** | xlsx | **2.276 respuestas**, 41 entidades, Línea 195. Incluye "¿Por qué no fue resuelta?" y razones en texto | Línea base del canal telefónico; razones de no resolución → casos |
| **Encuesta de satisfacción · canal virtual** | xlsx | **793 respuestas**, 18 entidades (chat, portal, Chatico, Bogotá Te Escucha) | Línea base del canal virtual |
| **Diagnóstico 2026** | xlsx, 4 hojas | Agenda por ciclos (1 inicial, 2 avanzado, 3 intensivo), temáticas por ciclo, consolidado de necesidades por fuente con tipo de habilidad, matriz de ejes | **Catálogo de cursos y sesiones**, relación tema ↔ eje ↔ ciclo |
| **Diagnóstico 2025** | PDF, 19 págs. | Necesidades 2024 (18 % inteligencia emocional y estrés, 14 % enfoque diferencial), caracterización de participantes (82,8 % virtual sincrónico), 46 entidades con programas, modelo Hacer / Contener / Solucionar / Reaccionar | Pesos del diagnóstico; validación de que el problema es real |
| **Manual de Servicio a la Ciudadanía v3** | PDF (caps. 1–3) | Principios, **8 competencias** (§1.3), protocolos por canal, atención diferencial | Taxonomía de habilidades; base de conocimiento de Lucero; referencia de cada caso |
| **Power BI de asistencia** | Tablero público | Asistencia, participación y entidades vinculadas 2025–2026 | Carga histórica de asistencias y certificaciones (exporte del modelo que entrega el equipo) |
| **Pruebas de conocimiento** | A demanda | Nivel de apropiación | Tabla `prueba_intento`; brecha técnica del diagnóstico |
| **SIGEP II vía Croma** | API | Entidades del Distrito y conteo de servidores y contratistas | Catálogo de entidades y denominador de la planta |

### Hallazgos que cambian el diseño

1. **Las encuestas ciudadanas no identifican al servidor.** Solo llegan hasta entidad, punto y trámite. Por eso hoy no se puede comparar "con certificado vs. sin certificado" a nivel de persona. **El QR por servidor es la pieza que hace medible el impacto.** Mientras se adopta, la comparación se hace por punto de atención (METRICAS §3).
2. **Efecto techo.** En el canal presencial el trato promedia **4,83 / 5** (97,1 % califica 4 o 5) y el 95,2 % dice que su trámite se resolvió. Un promedio tan alto casi no puede subir. Medimos el cambio con las colas: **% de calificaciones 1–3**, **% no resuelto** y **% que no recomendaría**. En el canal telefónico (trato 4,44; 80,7 % resuelto) y en el virtual (69,4 % resuelto; 71,0 % recomendaría) hay más margen.
3. **Los textos libres son una mina de casos.** Las razones de "no resuelto" y las observaciones ("Llevo sentado media hora en el módulo 10", "Me remitieron a otra entidad y no hicieron…") son situaciones reales para sembrar la Liga Confía desde el primer día, después de anonimizarlas.
4. **Los nombres de entidad no coinciden entre fuentes.** Vienen truncados en las encuestas ("Secretaría General Alcaldía Mayor de Bog…") y escritos distinto en SIGEP. Se necesita una tabla de equivalencias (`entidad_alias`).

## 2. Modelo conceptual

```mermaid
erDiagram
  ENTIDAD ||--o{ PUNTO_ATENCION : tiene
  ENTIDAD ||--o{ VINCULACION : emplea
  PERSONA ||--o{ VINCULACION : "trabaja en (historial)"
  PERSONA ||--o{ DIAGNOSTICO_RESULTADO : responde
  PERSONA ||--o{ RUTA_ITEM : "tiene ruta"
  CURSO ||--o{ SESION : "se dicta en"
  CURSO }o--o{ HABILIDAD : desarrolla
  SESION ||--o{ INSCRIPCION : recibe
  SESION ||--o{ ASISTENCIA : registra
  SESION ||--o{ FEEDBACK_SESION : recibe
  PERSONA ||--o{ ASISTENCIA : asiste
  PERSONA ||--o{ CERTIFICACION : obtiene
  PERSONA ||--o{ COMPI_PAREJA : "forma pareja"
  PERSONA ||--o{ CASO : "crea (con Lucero)"
  CASO ||--o{ CASO_OPCION : tiene
  CASO ||--o{ PRACTICA_INTENTO : "se practica"
  PERSONA ||--o{ PRACTICA_INTENTO : practica
  PERSONA ||--o{ EVENTO_LUCES : gana
  PERSONA ||--|| QR_SERVIDOR : porta
  QR_SERVIDOR ||--o{ CALIFICACION_CIUDADANA : recibe
  ENTIDAD ||--o{ ENCUESTA_CANAL_RESPUESTA : "es evaluada en"
  PERSONA ||--o{ ACTIVIDAD : "usa la plataforma"
```

Principio clave: **la historia es de la persona, no del cargo.** `persona` es estable (identificada por documento cifrado), y `vinculacion` guarda en qué entidad, punto y canal estuvo y cuándo. Si alguien rota, conserva sus sesiones, su certificación, sus Luces y su racha, y la nueva entidad la cuenta desde su fecha de ingreso.

## 3. Esquema PostgreSQL

Tres esquemas:

- `core`: datos operativos de la aplicación (escritura por la API).
- `staging`: cargas crudas de fuentes externas (encuestas, Moodle, Teams, SIGEP), tal como llegan.
- `analytics`: vistas y vistas materializadas para dashboards y Power BI (solo lectura).

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;     -- pgvector, para búsqueda en el Manual y casos similares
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
  embedding     vector(1024),                       -- para evitar duplicados y recomendar similares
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
  texto     text NOT NULL,
  embedding vector(1024)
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
```

### Seguridad por fila

```sql
ALTER TABLE core.calificacion_ciudadana ENABLE ROW LEVEL SECURITY;
-- El servidor ve las suyas; el enlace ve las de su entidad solo a través de vistas agregadas (n ≥ 5)
CREATE POLICY propia ON core.calificacion_ciudadana
  USING (persona_id = current_setting('app.persona_id')::uuid);
```

La API fija `app.persona_id` y `app.rol` en cada transacción. Las vistas de `analytics` se exponen a la entidad ya agregadas.

## 4. Cargas (ETL)

| Job | Frecuencia | Origen → destino | Lógica clave |
|---|---|---|---|
| `encuestas_canal` | Semanal (o al subir archivo) | xlsx → `staging.encuesta_canal_respuesta` | Encabezados normalizados; limpia `\xa0` en sexo y localidad; `Sí/No` → boolean; deduplica por `inicio_grabado`; resuelve entidad con `entidad_alias` y reporta las que no encuentra |
| `sigep_entidades` | Semanal | Croma `entities-search` + `servants-search` → `core.entidad` | Solo guarda conteos; respeta 100 llamadas al día |
| `teams_asistencia` | 1 h después de cada Miércoles de Servicio | Graph `attendanceReports` → `core.asistencia` | Cuenta si estuvo conectado ≥ 70 % de la duración; une por `entra_oid` o correo |
| `moodle_avance` | Diario | Moodle WS / CSV → `core.asistencia` (`fuente='moodle'`) | Módulo completado = asistencia a la sesión asincrónica correspondiente |
| `historico_powerbi` | Una vez | Exporte del modelo 2025–2026 → `core.asistencia`, `core.certificacion` | Carga inicial para que la recurrencia funcione desde el día 1 |
| `certificar` | Diario | `core.asistencia` → `core.certificacion` | ≥ 3 asistencias válidas en el año → certificado + correo + evento de Luces |
| `recordacion_3m` | Diario | Sesiones de hace 90 días → mensaje a asistentes | Una pregunta abierta por WhatsApp, Teams o PWA; la respuesta va a `recordacion_respuesta` |
| `refresh_analytics` | Cada hora | `core` → `analytics` | `REFRESH MATERIALIZED VIEW CONCURRENTLY` |

## 5. Gamificación: Puntos de Confianza

Los puntos se llamaban «Luces»; en la base el libro contable sigue siendo `core.evento_luces`. Manda la tabla oficial del sistema académico v2 (`apps/web/src/lib/academico/motor.ts`, `PUNTOS`). Se ganan **por participar, nunca por acertar**, y nunca son condición para un diploma. Especificación completa: decisiones D-36 a D-41 de la experiencia gamificada.

| Acción | Puntos | Límite |
|---|---|---|
| Curso fundamental digital aprobado | 50 | — |
| Taller fundamental | 100 | — |
| Curso complementario virtual / presencial | 50 / 75 | — |
| Caso independiente completado (incluye el Caso de la Semana) | 10 | No se duplican los casos dentro de un curso |
| Caso comunitario validado y publicado | 100 | — |
| Actividad de compicuidador validada por ambos | 25 | 1 por semana |
| Speaker o testimonio validado | 150 | — |
| Diploma Fundamentos | 300 | — |

- **Racha semanal**, no diaria: la persona elige su meta (1 a 5 días por semana) y puede pausarla (vacaciones, incapacidad, licencia) sin explicar el motivo ni perder lo acumulado.
- **Sin rankings entre personas ni entre entidades.** Las ligas individuales (bronce a diamante) se quitaron; `core.liga_semana` queda sin uso.
- **Liga de la semana = meta compartida de la entidad**: que practique 1 de cada 10 personas que atienden a la ciudadanía (mínimo 3). Muestra cuántas van, si tú y tu compi ya sumaron y cómo les fue la semana pasada; nunca puestos ni posiciones.
- Implementación (`db/014_racha_liga_compi.sql`, `apps/web/src/lib/comunidad.ts`, sección «Tu racha», «Liga de la semana» y «Tu compi del cuidado» en `/servidor/perfil` y resumen en el inicio):
  - Un día cuenta si la persona respondió un caso (`core.practica_intento`: práctica diaria o lección) o ganó puntos por algo que hizo (`core.evento_luces`, sin contar calificaciones ciudadanas recibidas).
  - Racha: semanas seguidas con días ≥ meta (`core.racha_ajuste`); la semana en curso y las semanas en pausa (`core.racha_pausa`) no la rompen.
  - Compi: «Buscar mi compi» empareja con alguien de la misma entidad sin pareja (primero del mismo canal). Una actividad (`core.compi_actividad`) da 25 puntos a cada uno cuando ambos confirman, una vez por semana (`referencia = compi:<semana>`).
  - La práctica diaria guarda cada respuesta (`POST /api/practica`) y da 10 puntos la primera vez por caso, sin importar si acertó.
- `lib/calificacion.ts` todavía da 5 puntos por calificación ciudadana recibida (sin importar la nota). Pendiente decidir con el equipo, porque el sistema v2 dice «no premiar calificaciones ciudadanas».

## 6. Vistas por usuario (`analytics`)

```sql
-- Servidor: su tablero personal
CREATE VIEW analytics.v_servidor_resumen AS
SELECT p.id AS persona_id,
       (SELECT count(*) FROM core.asistencia a WHERE a.persona_id = p.id AND a.valida) AS sesiones,
       (SELECT array_agg(anio ORDER BY anio) FROM core.certificacion c WHERE c.persona_id = p.id) AS anios_certificado,
       (SELECT coalesce(sum(luces),0) FROM core.evento_luces e WHERE e.persona_id = p.id) AS luces,
       (SELECT round(avg(trato),2) FROM core.calificacion_ciudadana q
         WHERE q.persona_id = p.id AND q.en > now() - interval '90 days') AS trato_90d,
       (SELECT count(*) FROM core.calificacion_ciudadana q
         WHERE q.persona_id = p.id AND q.en > now() - interval '90 days') AS calificaciones_90d
FROM core.persona p;

-- Entidad: avance de certificación (regla oficial: ≥ 10 % de quienes atienden)
CREATE MATERIALIZED VIEW analytics.mv_entidad_avance AS
WITH planta AS (
  SELECT entidad_id, count(DISTINCT persona_id) AS atienden
  FROM core.vinculacion WHERE hasta IS NULL AND atiende_ciudadania GROUP BY 1),
cert AS (
  SELECT v.entidad_id, count(DISTINCT c.persona_id) AS certificados
  FROM core.certificacion c
  JOIN core.vinculacion v ON v.persona_id = c.persona_id AND v.hasta IS NULL AND v.atiende_ciudadania
  WHERE c.anio = extract(year FROM now()) GROUP BY 1)
SELECT e.id AS entidad_id, e.nombre, e.sector,
       coalesce(pl.atienden,0) AS planta_atencion,
       e.planta_sigep_servidores + coalesce(e.planta_sigep_contratistas,0) AS planta_sigep_total,
       coalesce(ce.certificados,0) AS certificados,
       round(100.0 * coalesce(ce.certificados,0) / nullif(pl.atienden,0), 1) AS pct_certificado,
       coalesce(ce.certificados,0) >= ceil(0.10 * coalesce(pl.atienden,0)) AND pl.atienden > 0 AS entidad_certificada
FROM core.entidad e
LEFT JOIN planta pl ON pl.entidad_id = e.id
LEFT JOIN cert ce ON ce.entidad_id = e.id;

-- Entidad: calificación ciudadana agregada (privacidad: n ≥ 5)
CREATE MATERIALIZED VIEW analytics.mv_entidad_calificacion_mes AS
SELECT entidad_id, date_trunc('month', en) AS mes, canal,
       count(*) AS n,
       round(avg(trato),2) AS trato_prom,
       round(100.0 * avg((trato <= 3)::int),1) AS pct_trato_bajo,
       round(100.0 * avg((NOT resuelto)::int),1) AS pct_no_resuelto
FROM core.calificacion_ciudadana
GROUP BY 1,2,3 HAVING count(*) >= 5;

-- Secretaría General: ranking entre entidades
CREATE VIEW analytics.v_ranking_entidades AS
SELECT a.entidad_id, a.nombre, a.pct_certificado,
       rank() OVER (ORDER BY a.pct_certificado DESC NULLS LAST) AS puesto_certificacion,
       c.trato_prom,
       rank() OVER (ORDER BY c.trato_prom DESC NULLS LAST) AS puesto_trato
FROM analytics.mv_entidad_avance a
LEFT JOIN LATERAL (
  SELECT round(sum(trato_prom*n)/sum(n),2) AS trato_prom
  FROM analytics.mv_entidad_calificacion_mes m
  WHERE m.entidad_id = a.entidad_id AND m.mes >= date_trunc('month', now()) - interval '3 months'
) c ON true;

-- Equipo central: sesiones mejor calificadas
CREATE VIEW analytics.v_sesiones_ranking AS
SELECT s.id, c.nombre AS curso, s.modalidad, s.inicio,
       count(DISTINCT a.persona_id) AS asistentes,
       round(avg(f.satisfaccion),2) AS satisfaccion, round(avg(f.utilidad),2) AS utilidad,
       count(f.id) AS respuestas_feedback
FROM core.sesion s JOIN core.curso c ON c.id = s.curso_id
LEFT JOIN core.asistencia a ON a.sesion_id = s.id AND a.valida
LEFT JOIN core.feedback_sesion f ON f.sesion_id = s.id
GROUP BY 1,2,3,4;
```

Qué ve cada usuario:

| Vista | Servidor | Entidad | Secretaría General |
|---|---|---|---|
| Trayectoria, ruta, certificación, Luces, racha | ✅ propia | — | — |
| Calificación ciudadana propia (detalle + resumen IA) | ✅ privada | Solo si el servidor la comparte | — |
| Calificación ciudadana agregada (n ≥ 5) | Su punto vs. su entidad | ✅ por punto, canal y mes | ✅ todo el Distrito |
| % de la planta certificado y meta del 10 % | — | ✅ | ✅ por entidad |
| Ranking entre entidades | Posición de su entidad | ✅ | ✅ |
| Sesiones: asistencia, satisfacción, temas del feedback (IA) | — | Sus sesiones propias | ✅ |
| Los 4 indicadores del reto | — | ✅ los de su entidad | ✅ (METRICAS.md) |
| Uso activo y retención de la plataforma | — | ✅ | ✅ |
| Casos publicados y autores destacados | ✅ | ✅ | ✅ |
