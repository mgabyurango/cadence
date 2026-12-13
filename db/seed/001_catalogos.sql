-- Catálogos base: habilidades (Manual v3 §1.3 + ejes del programa), cursos (Diagnóstico / Plan 2026),
-- preguntas del diagnóstico y casos de ejemplo para la Liga Confía.
-- Idempotente: se puede correr varias veces.
BEGIN;

-- ===== Habilidades =====
INSERT INTO core.habilidad (eje, nombre) VALUES
  ('tecnica',        'Protocolos por canal'),
  ('tecnica',        'Atención diferencial'),
  ('tecnica',        'Gestión de peticiones'),
  ('tecnica',        'Conocimiento de la oferta distrital'),
  ('tecnica',        'Lenguaje claro'),
  ('socioemocional', 'Empatía'),
  ('socioemocional', 'Comunicación efectiva'),
  ('socioemocional', 'Resolución de conflictos'),
  ('socioemocional', 'Manejo del estrés y autocuidado'),
  ('socioemocional', 'Trabajo en equipo'),
  ('estrategica',    'Gestión del tiempo'),
  ('estrategica',    'Toma de decisiones'),
  ('estrategica',    'Proactividad'),
  ('estrategica',    'Atención al detalle'),
  ('estrategica',    'Adaptación al cambio')
ON CONFLICT (nombre) DO NOTHING;

-- ===== Cursos (temáticas del Plan Anual 2026 por ciclo) =====
CREATE TEMP TABLE _curso (nombre text, tematica text, ciclo int, habilidades text[]) ON COMMIT DROP;
INSERT INTO _curso VALUES
  ('Conociendo la oferta distrital',                         'Tendencias de servicio a la ciudadanía', 1, '{Conocimiento de la oferta distrital}'),
  ('Herramientas tecnológicas para orientar a la ciudadanía','Tendencias de servicio a la ciudadanía', 2, '{Conocimiento de la oferta distrital,Adaptación al cambio}'),
  ('Manejo de masas en puntos de atención',                  'Tendencias de servicio a la ciudadanía', 3, '{Gestión del tiempo,Toma de decisiones,Manejo del estrés y autocuidado}'),
  ('Manual v3: aspectos generales',                          'Protocolos de servicio a la ciudadanía', 1, '{Protocolos por canal}'),
  ('Manual v3: enfoques para la atención',                   'Protocolos de servicio a la ciudadanía', 2, '{Atención diferencial,Empatía}'),
  ('Manual v3: protocolos ante situaciones específicas',     'Protocolos de servicio a la ciudadanía', 3, '{Protocolos por canal,Resolución de conflictos}'),
  ('Lenguaje claro: conceptos',                              'Comunicación efectiva y lenguaje claro', 1, '{Lenguaje claro,Comunicación efectiva}'),
  ('Lenguaje claro: uso práctico',                           'Comunicación efectiva y lenguaje claro', 2, '{Lenguaje claro,Comunicación efectiva}'),
  ('Lenguaje claro: experiencias significativas',            'Comunicación efectiva y lenguaje claro', 3, '{Lenguaje claro,Atención al detalle}'),
  ('Derecho de petición: generalidades',                     'Gestión de peticiones ciudadanas',       1, '{Gestión de peticiones}'),
  ('Bogotá te Escucha',                                      'Gestión de peticiones ciudadanas',       2, '{Gestión de peticiones,Atención al detalle}'),
  ('Calidad de las respuestas a peticiones',                 'Gestión de peticiones ciudadanas',       3, '{Gestión de peticiones,Lenguaje claro}'),
  ('Dimensiones del SER',                                    'Exploración del SER en el servicio',     1, '{Empatía,Manejo del estrés y autocuidado}'),
  ('Competencias para el servicio',                          'Exploración del SER en el servicio',     2, '{Trabajo en equipo,Proactividad}'),
  ('Liderazgo en el servicio',                               'Exploración del SER en el servicio',     3, '{Toma de decisiones,Proactividad}'),
  ('Autogestión emocional en la atención',                   'Voces expertas en servicio',             1, '{Manejo del estrés y autocuidado}'),
  ('Comprensión del ciudadano y su contexto',                'Voces expertas en servicio',             1, '{Empatía,Atención diferencial,Resolución de conflictos}');

INSERT INTO core.curso (nombre, tematica, ciclo)
SELECT c.nombre, c.tematica, c.ciclo FROM _curso c
WHERE NOT EXISTS (SELECT 1 FROM core.curso x WHERE x.nombre = c.nombre);

INSERT INTO core.curso_habilidad (curso_id, habilidad_id)
SELECT cu.id, h.id
FROM _curso c
JOIN core.curso cu ON cu.nombre = c.nombre
JOIN core.habilidad h ON h.nombre = ANY (c.habilidades)
ON CONFLICT DO NOTHING;

-- ===== Diagnóstico v2026-1 (borrador; el equipo de contenido lo ajusta) =====
CREATE TEMP TABLE _preg (bloque text, habilidad text, enunciado text, opciones jsonb) ON COMMIT DROP;
INSERT INTO _preg VALUES
  ('autorreflexion','Empatía',                         'Cuando un ciudadano llega molesto, logro entender qué necesita antes de responder.', NULL),
  ('autorreflexion','Manejo del estrés y autocuidado', 'Al final de una jornada difícil, tengo formas de recuperarme.', NULL),
  ('autorreflexion','Lenguaje claro',                  'Explico los trámites sin usar siglas ni términos técnicos.', NULL),
  ('autorreflexion','Gestión del tiempo',              'En horas pico logro priorizar sin descuidar a quien estoy atendiendo.', NULL),
  ('autorreflexion','Trabajo en equipo',               'Pido ayuda a mis compañeros cuando no sé la respuesta.', NULL),
  ('tecnico','Atención diferencial',
   'Llega una persona sorda al módulo y no hay intérprete disponible. ¿Qué haces primero?',
   '[{"texto":"Hablo más alto y despacio","puntaje":0},
     {"texto":"Le ofrezco comunicarnos por escrito o con el servicio de interpretación en línea (Centro de Relevo) y le doy atención preferencial","puntaje":100},
     {"texto":"Le pido que vuelva con un acompañante","puntaje":0}]'),
  ('tecnico','Protocolos por canal',
   'En una llamada, necesitas consultar algo que tardará unos minutos. ¿Qué haces?',
   '[{"texto":"Dejo la llamada en silencio sin avisar","puntaje":0},
     {"texto":"Le explico que voy a consultar, le pregunto si puede esperar y le digo cuánto tiempo aproximado","puntaje":100},
     {"texto":"Le digo que llame más tarde","puntaje":20}]'),
  ('tecnico','Gestión de peticiones',
   'Un ciudadano dice que su petición no ha sido respondida. ¿Qué es lo más útil?',
   '[{"texto":"Le digo que espere, que ya le responderán","puntaje":10},
     {"texto":"Consulto el radicado en Bogotá te Escucha, le informo el estado y el término legal de respuesta","puntaje":100},
     {"texto":"Le pido que radique una nueva petición","puntaje":20}]'),
  ('situacional','Resolución de conflictos',
   'Un ciudadano lleva 40 minutos esperando y empieza a gritarte. ¿Qué haces?',
   '[{"texto":"Le pido que se calme o llamo a seguridad","puntaje":20},
     {"texto":"Reconozco su molestia por la espera, le explico qué pasó y qué puedo hacer ahora mismo","puntaje":100},
     {"texto":"Sigo atendiendo sin responder a lo que dice","puntaje":30}]'),
  ('situacional','Manejo del estrés y autocuidado',
   'No sabes la respuesta a la pregunta de un ciudadano y la fila es larga. ¿Qué haces?',
   '[{"texto":"Doy la respuesta que me parece más probable","puntaje":0},
     {"texto":"Le digo: ''Deme un minuto, consulto para darle una respuesta correcta'' y consulto","puntaje":100},
     {"texto":"Lo remito a otra entidad para avanzar con la fila","puntaje":10}]');

INSERT INTO core.diagnostico_pregunta (version, bloque, habilidad_id, enunciado, opciones)
SELECT 'v2026-1', p.bloque, h.id, p.enunciado, p.opciones
FROM _preg p JOIN core.habilidad h ON h.nombre = p.habilidad
WHERE NOT EXISTS (SELECT 1 FROM core.diagnostico_pregunta x WHERE x.enunciado = p.enunciado);

-- ===== Casos de ejemplo para la Liga Confía =====
-- Inspirados en razones reales de "no resuelto" de las encuestas sep–dic 2026, anonimizados.
DO $$
DECLARE cid bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.caso WHERE titulo = 'Me remitieron a otra entidad y nadie me atendió') THEN
    INSERT INTO core.caso (origen, canal, titulo, situacion, referencia_manual, dificultad, estado)
    VALUES ('encuesta_ciudadana', 'presencial', 'Me remitieron a otra entidad y nadie me atendió',
      'Una ciudadana llega a tu módulo en el SuperCADE. Dice que ya fue a otra entidad del mismo punto y la mandaron para acá, pero su trámite sí es de la otra entidad. Está cansada y lleva a su hijo de brazos.',
      'Manual v3 · Cap. 1 · Principio de coordinación, cooperación y articulación', 2, 'publicado')
    RETURNING id INTO cid;
    INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, explicacion) VALUES
      (cid, 'Le explicas que no es aquí y le indicas el módulo de la otra entidad.', false,
       'Es correcto en lo técnico, pero repite lo que ya le pasó: un nuevo "rebote" sin garantía de atención.'),
      (cid, 'Le das atención preferencial por ir con un menor, la acompañas o llamas al módulo correcto y te aseguras de que la reciban.', true,
       'Aplica atención preferencial y la articulación entre entidades: la ciudadana no debe cargar con la coordinación interna.'),
      (cid, 'Tomas sus datos y le dices que la llamarán.', false,
       'Deja el trámite sin resolver y sin un responsable claro.');
    INSERT INTO core.caso_habilidad SELECT cid, id FROM core.habilidad WHERE nombre IN ('Atención diferencial','Proactividad','Trabajo en equipo');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM core.caso WHERE titulo = 'Cerraron mi solicitud sin darme solución') THEN
    INSERT INTO core.caso (origen, canal, titulo, situacion, referencia_manual, dificultad, estado)
    VALUES ('encuesta_ciudadana', 'telefonico', 'Cerraron mi solicitud sin darme solución',
      'Un ciudadano llama a la Línea 195. Dice que su solicitud aparece cerrada, pero el problema sigue igual. Está molesto y te pide hablar con "alguien que sí sepa".',
      'Manual v3 · Cap. 2 · Protocolo canal telefónico', 2, 'publicado')
    RETURNING id INTO cid;
    INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, explicacion) VALUES
      (cid, 'Le dices que si está cerrada no puedes hacer nada.', false,
       'Cierra la conversación sin orientar y aumenta la desconfianza.'),
      (cid, 'Reconoces su molestia, consultas el número de la solicitud, le explicas por qué se cerró y le ayudas a radicar una reapertura o un reclamo con número de seguimiento.', true,
       'Escucha activa + información verificable + un siguiente paso concreto con trazabilidad.'),
      (cid, 'Lo transfieres a otra extensión para que lo atiendan allá.', false,
       'Transferir sin contexto obliga a repetir la historia. Si transfieres, antes resume el caso a quien recibe.');
    INSERT INTO core.caso_habilidad SELECT cid, id FROM core.habilidad WHERE nombre IN ('Gestión de peticiones','Empatía','Comunicación efectiva');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM core.caso WHERE titulo = 'Llevo media hora sentado esperando') THEN
    INSERT INTO core.caso (origen, canal, titulo, situacion, referencia_manual, dificultad, estado)
    VALUES ('encuesta_ciudadana', 'presencial', 'Llevo media hora sentado esperando',
      'Un adulto mayor se acerca a tu módulo sin turno: lleva media hora esperando frente a otro módulo vacío y nadie le ha dicho nada.',
      'Manual v3 · Cap. 3 · Atención preferencial a personas mayores', 1, 'publicado')
    RETURNING id INTO cid;
    INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, explicacion) VALUES
      (cid, 'Le pides que tome turno como todos.', false,
       'Las personas mayores tienen derecho a atención preferencial.'),
      (cid, 'Te disculpas por la espera, verificas qué necesita y lo atiendes o lo acompañas a quien pueda atenderlo de inmediato.', true,
       'Atención preferencial y reconocimiento de la espera: dos frases que cambian la experiencia.'),
      (cid, 'Le dices que el módulo vacío está en almuerzo.', false,
       'Informa, pero no resuelve ni aplica la atención preferencial.');
    INSERT INTO core.caso_habilidad SELECT cid, id FROM core.habilidad WHERE nombre IN ('Atención diferencial','Empatía','Atención al detalle');
  END IF;
END $$;

COMMIT;
