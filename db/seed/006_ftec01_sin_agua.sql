-- F-TEC-01 «Conoce tu Distrito»: las 8 claves de actuación y la lección ancla «Sin agua» (U2, lección 1).
-- Contenido propuesto por el equipo con base en los documentos del repo. El equipo lo aprobó el 13-dic-2026
-- para el piloto; EHS lo sigue validando durante el piloto (D-49, D-51). Las fuentes se verificaron el 13-dic-2026.
-- Se puede correr varias veces: si la lección ya existe, no la duplica (solo la deja publicada).

INSERT INTO academico.clave (id, curso_id, familia_id, orden, conducta, fuente, fuente_ubicacion, verificado_en) VALUES
 ('F-TEC-01-K1','F-TEC-01','TEC-01',1,'Si no es mi competencia, lo digo de inmediato y oriento a la persona',
  'Ley 1437 de 2011, art. 21, sustituido por la Ley 1755 de 2015; Manual de Competencias Distrital','§1.2','2026-12-13'),
 ('F-TEC-01-K2','F-TEC-01','TEC-01',2,'Dirijo a la persona a la entidad competente desde la primera vez',
  'Manual de Competencias Distrital (2022, act. 2023); Informe de Necesidades de Cualificación 2025','Traslados innecesarios','2026-12-13'),
 ('F-TEC-01-K3','F-TEC-01','TEC-01',3,'Ubico la entidad por el sector al que pertenece',
  'Organigrama Distrital','Actualización de septiembre de 2025','2026-12-13'),
 ('F-TEC-01-K4','F-TEC-01','TEC-01',4,'Distingo las entidades de la administración de los organismos de control',
  'Organigrama Distrital','Actualización de septiembre de 2025','2026-12-13'),
 ('F-TEC-01-K5','F-TEC-01','TEC-01',5,'Consulto la fuente oficial vigente antes de responder',
  'Guía de Trámites y Servicios de Bogotá','bogota.gov.co/servicios','2026-12-13'),
 ('F-TEC-01-K6','F-TEC-01','TEC-02',6,'Verifico el canal de atención antes de remitir',
  'Manual de Servicio a la Ciudadanía V3','Cap. II, canales de atención','2026-12-13'),
 ('F-TEC-01-K7','F-TEC-01','TEC-01',7,'Uso la Línea 195, Bogotá Te Escucha, la RedCADE y las Rutas de Servicio para orientar',
  'Guía de Trámites y Servicios de Bogotá; Decreto 847 de 2019','Art. 15 (sistema distrital de peticiones)','2026-12-13'),
 ('F-TEC-01-K8','F-TEC-01','SOC-05',8,'Pido un momento y le digo a la persona qué estoy haciendo mientras consulto',
  'Práctica recomendada por el equipo EHS (sin documento)','D-19','2026-12-13')
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  l text := 'F-TEC-01-U2-L1';
  c1 bigint; c2 bigint; c3 bigint; c4 bigint; c5 bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM academico.leccion WHERE id = l) THEN RETURN; END IF;

  INSERT INTO academico.leccion (id, curso_id, unidad, orden, titulo, objetivo, minutos, estado)
  VALUES (l, 'F-TEC-01', 2, 1, 'Sin agua',
          'Orientar a la persona hacia la entidad competente, consultando la fuente oficial y explicándole qué estás haciendo.',
          7, 'publicado');

  -- 1. Qué preguntar (plantilla 1 · Decide en la escena)
  INSERT INTO core.caso (origen, canal, titulo, situacion, pregunta, referencia_manual, estado, familia_id, clave_id, nivel, plantilla, uso, verificado_en, eje)
  VALUES ('equipo','territorial','Sin agua · qué preguntar',
          'Doña Carmen te encuentra en la jornada del barrio: «Llevo dos días sin agua en la casa y nadie me dice nada».',
          '¿Qué le preguntas primero?',
          'Manual de Competencias Distrital §2.12.5 (Empresa de Acueducto: suspensión y restablecimiento del servicio)',
          'publicado','TEC-01','F-TEC-01-K2','reconocer',1,'leccion','2026-12-13','tecnica')
  RETURNING id INTO c1;
  INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, puntaje, es_grave, consecuencia, explicacion) VALUES
   (c1,'«¿Es solo en su casa o en todo el barrio? ¿Le llegó algún aviso?»',true,3,false,
    'Doña Carmen te cuenta que es en toda la cuadra y que no recibió aviso. Ya sabes que es un tema del servicio de acueducto.',
    'Con dos preguntas sabes qué necesita y a quién le corresponde. Así la diriges bien desde la primera vez.'),
   (c1,'«¿Ya pagó el recibo?»',false,2,false,
    'Doña Carmen se incomoda: sí pagó. Tienes un dato, pero todavía no sabes si el problema es de su casa o del barrio.',
    'Es una pregunta razonable, pero empieza por suponer algo. Primero entiende qué está pasando.'),
   (c1,'«¿Me da su número de cédula?»',false,1,false,
    'Doña Carmen te da la cédula, pero sigues sin saber qué le pasa ni a dónde enviarla.',
    'Los datos personales no te dicen a quién le corresponde. Primero entiende la situación.');

  -- 2. A quién le corresponde (plantilla 6 · Une necesidad y entidad)
  INSERT INTO core.caso (origen, canal, titulo, situacion, pregunta, referencia_manual, estado, familia_id, clave_id, nivel, plantilla, uso, verificado_en, eje)
  VALUES ('equipo','territorial','Sin agua · a quién le corresponde',
          'Es en toda la cuadra, desde hace dos días, y no llegó ningún aviso.',
          '¿Qué entidad atiende la suspensión y el restablecimiento del servicio de agua?',
          'Manual de Competencias Distrital §2.12.5',
          'publicado','TEC-01','F-TEC-01-K2','reconocer',6,'leccion','2026-12-13','tecnica')
  RETURNING id INTO c2;
  INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, puntaje, es_grave, consecuencia, explicacion) VALUES
   (c2,'Empresa de Acueducto y Alcantarillado de Bogotá (EAAB)',true,3,false,
    'Doña Carmen va directo a donde pueden restablecerle el servicio.',
    'Según el Manual de Competencias (§2.12.5), la EAAB atiende la suspensión y el restablecimiento del servicio de acueducto.'),
   (c2,'Secretaría Distrital del Hábitat',false,1,false,
    'Doña Carmen va a la Secretaría del Hábitat y allá la remiten al Acueducto. Pierde otro día.',
    'La Secretaría del Hábitat está en el mismo sector, pero no presta el servicio. Ubicar el sector ayuda; falta llegar a la entidad que lo atiende.'),
   (c2,'Unidad Administrativa Especial de Servicios Públicos (UAESP)',false,1,false,
    'En la UAESP le explican que ellos no manejan el agua. Doña Carmen vuelve a empezar.',
    'La UAESP atiende servicios como aseo y alumbrado público (Manual de Competencias §2.12.2), no el acueducto.'),
   (c2,'La Alcaldía Local',false,1,false,
    'En la Alcaldía Local la escuchan, pero la tienen que remitir al Acueducto.',
    'La Alcaldía Local es cercana, pero no presta el servicio de agua. Dirigirla bien desde el inicio le ahorra vueltas.');

  -- 3. Busca tú (plantilla 7)
  INSERT INTO core.caso (origen, canal, titulo, situacion, pregunta, referencia_manual, estado, familia_id, clave_id, nivel, plantilla, uso, verificado_en, eje)
  VALUES ('equipo','territorial','Sin agua · dónde confirmar',
          'Ya sabes que le corresponde al Acueducto. Antes de decirle a dónde ir, quieres confirmar el canal correcto.',
          '¿Dónde lo confirmas?',
          'Guía de Trámites y Servicios de Bogotá (bogota.gov.co/servicios)',
          'publicado','TEC-01','F-TEC-01-K5','reconocer',7,'leccion','2026-12-13','tecnica')
  RETURNING id INTO c3;
  INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, puntaje, es_grave, consecuencia, explicacion) VALUES
   (c3,'En la Guía de Trámites y Servicios oficial, desde mi celular',true,3,false,
    'Encuentras el canal vigente en un minuto y se lo das a doña Carmen con seguridad.',
    'La fuente oficial vigente evita dar datos viejos. No tienes que saberlo de memoria: tienes que saber dónde buscar.'),
   (c3,'Le doy el número que recuerdo de memoria',false,1,false,
    'El número cambió hace meses. Doña Carmen llama y no le contestan.',
    'Los teléfonos y direcciones cambian. Por eso se consultan en la fuente oficial, no se memorizan.'),
   (c3,'Le digo que lo busque en internet',false,1,false,
    'Doña Carmen no sabe bien qué buscar y encuentra una página que no es oficial.',
    'Buscar tú en la fuente oficial es parte de orientar bien.');

  -- 4. Cómo orientar (plantilla 3 · Elige la frase)
  INSERT INTO core.caso (origen, canal, titulo, situacion, pregunta, referencia_manual, estado, familia_id, clave_id, nivel, plantilla, uso, verificado_en, eje)
  VALUES ('equipo','territorial','Sin agua · cómo orientar',
          'Doña Carmen te mira esperando una respuesta. Tú no atiendes el servicio de agua.',
          '¿Qué le dices?',
          'Ley 1437 de 2011, art. 21 (sustituido por la Ley 1755 de 2015); práctica recomendada por EHS',
          'publicado','TEC-01','F-TEC-01-K1','reconocer',3,'leccion','2026-12-13','tecnica')
  RETURNING id INTO c4;
  INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, puntaje, es_grave, consecuencia, explicacion) VALUES
   (c4,'«Esto lo atiende la Empresa de Acueducto. Deme un momento, estoy consultando en la guía oficial desde mi celular para darle el canal correcto.»',true,3,false,
    'Doña Carmen espera tranquila porque sabe qué estás haciendo, y se va con el canal correcto.',
    'Dices de inmediato quién es competente, orientas y le cuentas qué haces mientras consultas.'),
   (c4,'«Eso lo ve el Acueducto, vaya allá.»',false,2,false,
    'Doña Carmen sabe a quién ir, pero no cómo ni por qué canal.',
    'Bien que digas quién es competente. Falta darle el canal verificado.'),
   (c4,'«Búsquelo en internet, ahí sale.»',false,1,false,
    'Doña Carmen se va sin saber a dónde ir.',
    'La orientación es parte de tu trabajo, aunque el tema no sea de tu entidad.'),
   (c4,'«Eso no es aquí.»',false,0,true,
    'Doña Carmen se va sin ninguna orientación y sigue sin agua.',
    'Cuando no es tu competencia, igual debes orientar de inmediato a la persona (art. 21, Ley 1437 de 2011, sustituido por la Ley 1755 de 2015).');

  -- 5. Segunda oportunidad: la misma clave en otro canal (D-22)
  INSERT INTO core.caso (origen, canal, titulo, situacion, pregunta, referencia_manual, estado, familia_id, clave_id, nivel, plantilla, uso, verificado_en, eje)
  VALUES ('equipo','telefonico','Alumbrado apagado · por teléfono',
          'Un señor llama a la línea de tu entidad: «Hace una semana se apagaron los postes de mi cuadra y está muy oscuro».',
          '¿Qué haces?',
          'Manual de Competencias Distrital §2.12.2 (UAESP: alumbrado público); Ley 1437 de 2011, art. 21',
          'publicado','TEC-01','F-TEC-01-K1','vivir',1,'leccion','2026-12-13','tecnica')
  RETURNING id INTO c5;
  INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, puntaje, es_grave, consecuencia, explicacion) VALUES
   (c5,'Le explico que eso lo atiende la UAESP y, mientras sigue en la línea, le confirmo el canal en la guía oficial.',true,3,false,
    'El señor cuelga sabiendo a dónde reportarlo y por qué canal.',
    'La UAESP atiende el alumbrado público (Manual de Competencias §2.12.2). Orientaste de inmediato y con la fuente oficial.'),
   (c5,'Lo transfiero a otra extensión de mi entidad a ver si alguien sabe.',false,1,false,
    'El señor espera varios minutos y la llamada se cae.',
    'Transferir sin saber a dónde es un traslado innecesario. Primero ubica la entidad competente.'),
   (c5,'Le digo que llame al Acueducto.',false,1,false,
    'En el Acueducto le dicen que el alumbrado no es con ellos.',
    'El alumbrado público lo atiende la UAESP, no el Acueducto.'),
   (c5,'«Eso no es con nosotros», y termino la llamada.',false,0,true,
    'El señor se queda sin saber qué hacer y su cuadra sigue a oscuras.',
    'Aunque no sea tu competencia, debes orientarlo de inmediato.');

  INSERT INTO academico.leccion_paso (leccion_id, orden, tipo, contenido, caso_id) VALUES
   (l,0,'inicio','{"titulo":"Sin agua","texto":"Hoy acompañas a un gestor territorial en una jornada de barrio. Alguien necesita ayuda con algo que no es de su entidad."}',NULL),
   (l,1,'escena','{"personaje":"Doña Carmen","texto":"«Buenos días. Llevo dos días sin agua en la casa y nadie me dice nada. ¿Usted me puede ayudar?»","nota":"Eres gestor territorial. Tu entidad no presta el servicio de agua."}',NULL),
   (l,2,'decision','{}',c1),
   (l,3,'decision','{}',c2),
   (l,4,'decision','{}',c3),
   (l,5,'decision','{}',c4),
   (l,6,'decision','{"etiqueta":"Segunda oportunidad","intro":"Ahora la misma idea, en otro canal."}',c5),
   (l,7,'cierre','{"aprendiste":["Preguntar lo justo para saber qué necesita la persona","Ubicar la entidad competente desde la primera vez","Consultar el canal en la fuente oficial","Orientar de inmediato y contar qué estás haciendo"],"transferencia":"¿Dónde te podría pasar esto?"}',NULL);
END $$;

-- Bases donde la lección ya se había sembrado en revisión: quedan publicadas para el piloto.
UPDATE academico.leccion SET estado = 'publicado' WHERE id = 'F-TEC-01-U2-L1' AND estado = 'en_revision';
UPDATE core.caso c SET estado = 'publicado'
FROM academico.leccion_paso p
WHERE p.leccion_id = 'F-TEC-01-U2-L1' AND p.caso_id = c.id AND c.estado = 'en_revision';
