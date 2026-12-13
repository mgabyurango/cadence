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
INSERT INTO academico.diagnostico_version (id, banco, activa, nota) VALUES ('2.0-propuesta', '{"version":"2.0-propuesta","families":{"TEC-01":"Oferta distrital y competencias institucionales","TEC-02":"Canales, rutas y protocolos generales","TEC-03":"Gestión de peticiones","TEC-04":"Lenguaje claro y accesibilidad","TEC-05":"Herramientas digitales","TEC-06":"Gestión pública y normatividad","SOC-01":"Autoconocimiento","SOC-02":"Autorregulación y estrés","SOC-03":"Autocuidado y bienestar","SOC-04":"Empatía y escucha activa","SOC-05":"Comunicación interpersonal","SOC-06":"Contención emocional y PAP","EST-01":"Atención diferencial e inclusión","EST-02":"Conflictos","EST-03":"Situaciones imprevistas","EST-04":"Liderazgo y vocación","EST-05":"Innovación y diseño de experiencias","EST-06":"Seguimiento y evaluación","EST-07":"Atención territorial y articulación"},"questions":[{"id":"Q01","family":"TEC-01","text":"Un ciudadano pregunta por la suspensión del agua, fuera de las competencias de tu entidad. ¿Cómo actúas?","options":[{"id":"A","text":"Explico que no corresponde y termino la atención.","points":0},{"id":"B","text":"Identifico la entidad competente, verifico un canal oficial y explico cómo acceder.","points":3},{"id":"C","text":"Lo remito al Acueducto sin verificar el canal.","points":2},{"id":"D","text":"Le sugiero buscar en internet.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R01","text":"Puedo identificar la entidad competente ante una necesidad ciudadana."},"source":"CI 4, 32–33; TC 3"},{"id":"Q02","family":"TEC-02","text":"Una ciudadana necesita un trámite pero tiene dificultades para usar internet. ¿Qué haces?","options":[{"id":"A","text":"Entrego el enlace y sugiero pedir ayuda a un familiar.","points":1},{"id":"B","text":"Insisto en que debe hacerlo por internet.","points":0},{"id":"C","text":"Verifico canales y explico una alternativa accesible.","points":3},{"id":"D","text":"Indico un punto presencial sin verificar el trámite.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R02","text":"Puedo orientar hacia un canal adecuado y accesible."},"source":"TC 7; Manual II"},{"id":"Q03","family":"TEC-03","text":"Un ciudadano expresa verbalmente una inconformidad y solicita respuesta formal. ¿Qué haces?","options":[{"id":"A","text":"Explico radicación y seguimiento y aplico el procedimiento de mi rol.","points":3},{"id":"B","text":"Exijo que vuelva con una carta escrita.","points":0},{"id":"C","text":"Indico dónde presentar la petición sin explicar seguimiento.","points":2},{"id":"D","text":"Respondo verbalmente y cierro el asunto.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R03","text":"Sé orientar para presentar y seguir una petición."},"source":"CI 2–3, 22; TC 9"},{"id":"Q04","family":"TEC-04","text":"Una persona no entiende una explicación técnica. ¿Qué haces?","options":[{"id":"A","text":"Repito más lentamente.","points":1},{"id":"B","text":"Reformulo con palabras sencillas y verifico comprensión.","points":3},{"id":"C","text":"Sustituyo algunos términos técnicos.","points":2},{"id":"D","text":"Entrego el documento para que lo lea sola.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R04","text":"Puedo explicar información compleja de forma comprensible."},"source":"CI 6,10,12,28; TC 8"},{"id":"Q05","family":"TEC-05","text":"Necesitas verificar requisitos actualizados de un servicio desconocido. ¿Qué recurso usas?","options":[{"id":"A","text":"La primera respuesta de internet.","points":1},{"id":"B","text":"Lo que recuerdo de una capacitación.","points":0},{"id":"C","text":"Una consulta informal a un compañero.","points":2},{"id":"D","text":"Una fuente institucional vigente, verificando fecha y contrastando si es necesario.","points":3},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R05","text":"Sé encontrar información institucional actualizada con herramientas digitales."},"source":"CI 32; TC 3"},{"id":"Q06","family":"TEC-06","text":"Una persona solicita una excepción que no sabes si está permitida. ¿Qué haces?","options":[{"id":"A","text":"Hago la excepción sin verificar.","points":0},{"id":"B","text":"Rechazo inmediatamente.","points":1},{"id":"C","text":"Consulto lineamientos y busco una alternativa legítima.","points":3},{"id":"D","text":"Explico la regla general y remito sin explorar alternativas.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R06","text":"Comprendo los lineamientos y responsabilidades aplicables a mi trabajo."},"source":"CI 3,34; AC 6"},{"id":"Q07","family":"SOC-01","text":"Tras varias interacciones difíciles notas que respondes con tono cortante. ¿Qué haces?","options":[{"id":"A","text":"Identifico emoción y detonante y ajusto mi actuación.","points":3},{"id":"B","text":"Sigo atendiendo porque todos tenemos días difíciles.","points":1},{"id":"C","text":"Reconozco mi molestia sin examinar su efecto.","points":2},{"id":"D","text":"Atribuyo el problema exclusivamente a los ciudadanos.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R07","text":"Reconozco mis emociones y su influencia en mi atención."},"source":"CI 16,23,29; TC 20"},{"id":"Q08","family":"SOC-02","text":"Hay una fila extensa y empiezas a sentirte desbordado. ¿Qué haces?","options":[{"id":"A","text":"Acelero aunque disminuya la calidad.","points":1},{"id":"B","text":"Reconozco la sobrecarga, uso una estrategia breve de regulación y solicito apoyo si hace falta.","points":3},{"id":"C","text":"Intento mantener la calma y sigo al mismo ritmo.","points":2},{"id":"D","text":"Descargo mi frustración con la siguiente persona.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R08","text":"Puedo regular mis emociones en situaciones de presión."},"source":"CI 23,29; TC 20–21"},{"id":"Q09","family":"SOC-03","text":"Durante semanas terminas la jornada emocionalmente agotado. ¿Qué estrategia eliges?","options":[{"id":"A","text":"Espero las vacaciones.","points":1},{"id":"B","text":"Ignoro el agotamiento como inevitable.","points":0},{"id":"C","text":"Intento descansar mejor en casa.","points":2},{"id":"D","text":"Reviso hábitos, incorporo pausas y límites y busco apoyo institucional si persiste.","points":3},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R09","text":"Incorporo autocuidado y reconozco cuándo necesito apoyo."},"source":"CI 21,23,29; TC 23"},{"id":"Q10","family":"SOC-04","text":"Una ciudadana relata una situación compleja y repite detalles. ¿Cómo respondes?","options":[{"id":"A","text":"Escucho, reformulo y confirmo su necesidad principal.","points":3},{"id":"B","text":"Escucho hasta el final y explico el procedimiento.","points":2},{"id":"C","text":"Interrumpo frecuentemente para obtener datos.","points":1},{"id":"D","text":"Le digo que los detalles no importan.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R10","text":"Escucho activamente y comprendo necesidades de otras personas."},"source":"CI 16,29; TC 30"},{"id":"Q11","family":"SOC-05","text":"Un ciudadano insiste en una respuesta inmediata que no puedes proporcionar. ¿Qué dices?","options":[{"id":"A","text":"Ya le dije que debe esperar.","points":0},{"id":"B","text":"Entiendo su necesidad; permítame verificar para orientarlo correctamente.","points":3},{"id":"C","text":"No tengo esa información; voy a consultar.","points":2},{"id":"D","text":"Probablemente no se puede resolver hoy.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R11","text":"Puedo comunicar límites y desacuerdos respetuosamente."},"source":"CI 16,28–29"},{"id":"Q12","family":"SOC-06","text":"Una persona llora y manifiesta sentirse desbordada durante la atención. ¿Qué haces?","options":[{"id":"A","text":"Le digo que se calme para continuar.","points":0},{"id":"B","text":"Le aseguro que todo estará bien.","points":1},{"id":"C","text":"Doy espacio, escucho sin presionar, identifico necesidades inmediatas y activo apoyo especializado si corresponde.","points":3},{"id":"D","text":"Pauso la atención y ofrezco un momento para recuperarse.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R12","text":"Sé acompañar a una persona desbordada respetando los límites de mi rol."},"source":"CI 23; TC 22; Manual III"},{"id":"Q13","family":"EST-01","text":"Una persona con discapacidad llega con alguien que la apoya. ¿Cómo atiendes?","options":[{"id":"A","text":"Dirijo todo al acompañante.","points":0},{"id":"B","text":"Me dirijo a la persona, consulto sus preferencias y adapto la atención.","points":3},{"id":"C","text":"Atiendo a la persona y recurro al acompañante ante dificultades.","points":2},{"id":"D","text":"Uso el procedimiento habitual sin ajustes.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R13","text":"Puedo adaptar la atención a distintas necesidades."},"source":"CI 8,19,27,31,35–38; Manual III"},{"id":"Q14","family":"EST-02","text":"Un ciudadano eleva la voz por un problema que no puedes resolver directamente. ¿Qué haces?","options":[{"id":"A","text":"Elevo el tono.","points":0},{"id":"B","text":"Repito que no es mi responsabilidad.","points":1},{"id":"C","text":"Mantengo respeto, reconozco la inconformidad, explico límites y busco alternativas seguras o apoyo.","points":3},{"id":"D","text":"Mantengo calma y repito el procedimiento.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R14","text":"Puedo manejar conflictos e inconformidades."},"source":"CI 20; TC 32"},{"id":"Q15","family":"EST-03","text":"El sistema deja de funcionar mientras esperan varias personas. ¿Cómo actúas?","options":[{"id":"A","text":"Informo, activo el protocolo y comunico alternativas verificadas.","points":3},{"id":"B","text":"Sigo intentando sin informar.","points":1},{"id":"C","text":"Informo la falla y solicito apoyo.","points":2},{"id":"D","text":"Prometo que funcionará pronto sin confirmación.","points":0},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R15","text":"Sé activar protocolos ante situaciones imprevistas."},"source":"CI 24; Manual III"},{"id":"Q16","family":"EST-04","text":"Un compañero tiene dificultades recurrentes para orientar. ¿Qué haces?","options":[{"id":"A","text":"Lo critico frente a otros.","points":0},{"id":"B","text":"Comparto una herramienta útil y promuevo intercambio respetuoso.","points":3},{"id":"C","text":"Resuelvo dudas cuando me pide ayuda.","points":2},{"id":"D","text":"Considero que solo su jefe debe ayudar.","points":1},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R16","text":"Puedo contribuir a buenas prácticas entre compañeros."},"source":"CI 13,15,25; TC 10"},{"id":"Q17","family":"EST-05","text":"Muchos ciudadanos llegan sin documentos necesarios. ¿Qué propones?","options":[{"id":"A","text":"Repetir instrucciones más veces.","points":1},{"id":"B","text":"Asumir que no leen.","points":0},{"id":"C","text":"Investigar la confusión, probar una mejora y evaluar resultados.","points":3},{"id":"D","text":"Proponer un cartel más claro.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R17","text":"Puedo identificar problemas y proponer mejoras de experiencia."},"source":"CI 11,26; AC 14"},{"id":"Q18","family":"EST-06","text":"Varias evaluaciones señalan que tus explicaciones son difíciles de entender. ¿Qué haces?","options":[{"id":"A","text":"Identifico patrones, ajusto la comunicación y observo resultados posteriores.","points":3},{"id":"B","text":"Reviso el promedio sin cambiar nada.","points":1},{"id":"C","text":"Descarto los comentarios.","points":0},{"id":"D","text":"Intento mejorar a partir de algunos comentarios.","points":2},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R18","text":"Uso retroalimentación para mejorar mi actuación."},"source":"CI 5,26; AC 15"},{"id":"Q19","family":"EST-07","text":"Una necesidad territorial requiere varias entidades. ¿Cómo procedes?","options":[{"id":"A","text":"Atiendo únicamente lo de mi cargo.","points":1},{"id":"B","text":"Prometo resolver todo aunque no pueda.","points":0},{"id":"C","text":"Registro y remito a otra entidad.","points":2},{"id":"D","text":"Comprendo el contexto, identifico actores y coordino u oriento según mi rol.","points":3},{"id":"U","text":"No estoy seguro de cómo actuar","points":0,"uncertain":true}],"reflection":{"id":"R19","text":"Puedo comprender necesidades territoriales y articular actores según mi rol."},"source":"CI 7,16,21; AC 11–13"}],"reflection_options":[{"id":"0","text":"Necesito aprender a hacerlo","points":0},{"id":"1","text":"Puedo hacerlo con bastante apoyo","points":1},{"id":"2","text":"Puedo hacerlo aunque tengo dificultades","points":2},{"id":"3","text":"Puedo hacerlo con autonomía","points":3},{"id":"4","text":"Puedo hacerlo con autonomía y orientar a otros","points":4},{"id":"NA","text":"No he enfrentado esta situación / No aplica","points":null}],"motivation_questions":["Encuentro sentido en mi trabajo al servicio de la ciudadanía","Siento entusiasmo por mejorar la manera en que atiendo a las personas","Reconozco el impacto positivo que mi trabajo puede tener","Me interesa conocer experiencias y buenas prácticas de otros servidores","Encuentro razones que me motivan a continuar desarrollándome como servidor público"],"motivation_options":[{"id":"0","text":"Totalmente en desacuerdo","points":0},{"id":"1","text":"En desacuerdo","points":1},{"id":"2","text":"Ni de acuerdo ni en desacuerdo","points":2},{"id":"3","text":"De acuerdo","points":3},{"id":"4","text":"Totalmente de acuerdo","points":4},{"id":"NA","text":"Prefiero no responder","points":null}],"role_mapping":{"orientador":["TEC-01","TEC-02","TEC-04","SOC-04","SOC-05","EST-01","EST-02"],"territorial":["TEC-01","TEC-02","SOC-02","SOC-03","SOC-04","SOC-05","EST-01","EST-02","EST-03","EST-07"],"telefonico":["TEC-01","TEC-02","TEC-03","TEC-04","TEC-05","SOC-02","SOC-04","SOC-05","EST-02","EST-03"],"digital":["TEC-02","TEC-03","TEC-04","TEC-05","SOC-05","EST-01","EST-03"],"lider":["SOC-03","SOC-04","SOC-05","EST-04","EST-05","EST-06","EST-07"]}}'::jsonb, true, 'Textos operativos, no preguntas oficiales. Validar con EHS y piloto.') ON CONFLICT (id) DO UPDATE SET banco = EXCLUDED.banco;
COMMIT;
