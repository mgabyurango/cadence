-- Unifica las entidades que llegan con nombres escritos a mano en las encuestas.
--
-- Las encuestas traen variantes ("Hacienda", "Secretaria de hacienda", "Secretaría Distrital de
-- Hacienda - SDH") y el ETL crea una entidad por cada nombre distinto. Este archivo:
--   1. fusiona cada variante en su entidad oficial (mueve todas las referencias y deja el nombre
--      como alias en core.entidad_alias, así la línea base y el ETL las resuelven solas);
--   2. agrega alias comunes que todavía no han salido, para que futuras cargas no dupliquen;
--   3. desactiva lo que no es entidad del Distrito y corrige sectores "No aplica";
--   4. completa la sigla.
--
-- Trabaja por nombre (no por id), se puede correr las veces que sea, y no falla si una entidad
-- todavía no existe. Lo corre etl/cargar_encuestas.py al final; también a mano:
--   docker compose exec -T db psql -U confia -d confia < db/seed/002_entidades.sql

BEGIN;

CREATE TEMP TABLE _alias (alias text PRIMARY KEY, oficial text NOT NULL) ON COMMIT DROP;
INSERT INTO _alias (alias, oficial) VALUES
  -- vistos en las encuestas
  ('Acueducto',                         'Empresa de Acueducto y Alcantarillado de Bogotá ESP'),
  ('Acueducto de Bogotá',               'Empresa de Acueducto y Alcantarillado de Bogotá ESP'),
  ('Acueducto y alcantarillado',        'Empresa de Acueducto y Alcantarillado de Bogotá ESP'),
  ('Hacienda',                          'Secretaría Distrital de Hacienda - SDH'),
  ('Secretaria de hacienda',            'Secretaría Distrital de Hacienda - SDH'),
  ('Secretaria de movilidad',           'Secretaría Distrital de Movilidad - SDM'),
  -- variantes probables (aún no aparecen; evitan duplicados en la próxima carga)
  ('EAAB',                              'Empresa de Acueducto y Alcantarillado de Bogotá ESP'),
  ('Secretaría de Hacienda',            'Secretaría Distrital de Hacienda - SDH'),
  ('SDH',                               'Secretaría Distrital de Hacienda - SDH'),
  ('Movilidad',                         'Secretaría Distrital de Movilidad - SDM'),
  ('Secretaría de Movilidad',           'Secretaría Distrital de Movilidad - SDM'),
  ('SDM',                               'Secretaría Distrital de Movilidad - SDM'),
  ('Secretaría General',                'Secretaría General Alcaldía Mayor de Bogotá'),
  ('Secretaria general',                'Secretaría General Alcaldía Mayor de Bogotá'),
  ('Integración Social',                'Secretaría Distrital de Integración Social - SDIS'),
  ('Secretaria de integracion social',  'Secretaría Distrital de Integración Social - SDIS'),
  ('Planeación',                        'Secretaría Distrital de Planeación - SDP'),
  ('Secretaria de planeacion',          'Secretaría Distrital de Planeación - SDP'),
  ('Educación',                         'Secretaría de Educación del Distrito - SED'),
  ('Secretaria de educacion',           'Secretaría de Educación del Distrito - SED'),
  ('Transmilenio',                      'Empresa de Transporte del Tercer Milenio Transmilenio S.A.'),
  ('Catastro',                          'Unidad Administrativa Especial de Catastro Distrital - UAECD'),
  ('Bomberos',                          'Unidad Administrativa Especial Cuerpo Oficial Bomberos Bogotá - UAECOBB');

-- Pares (entidad duplicada -> entidad oficial), resueltos por los alias que ya existen
CREATE TEMP TABLE _fusion ON COMMIT DROP AS
SELECT DISTINCT d.entidad_id AS dup, o.entidad_id AS oficial
FROM _alias x
JOIN core.entidad_alias d ON d.alias = x.alias
JOIN core.entidad_alias o ON o.alias = x.oficial
WHERE d.entidad_id <> o.entidad_id;

-- Mover todo lo que apunte a la duplicada (las variantes no tienen datos propios, pero por si acaso)
UPDATE core.entidad_alias       t SET entidad_id            = f.oficial FROM _fusion f WHERE t.entidad_id            = f.dup;
UPDATE core.punto_atencion      t SET entidad_id            = f.oficial FROM _fusion f WHERE t.entidad_id            = f.dup;
UPDATE core.vinculacion         t SET entidad_id            = f.oficial FROM _fusion f WHERE t.entidad_id            = f.dup;
UPDATE core.rol_usuario         t SET entidad_id            = f.oficial FROM _fusion f WHERE t.entidad_id            = f.dup;
UPDATE core.sesion              t SET entidad_anfitriona_id = f.oficial FROM _fusion f WHERE t.entidad_anfitriona_id = f.dup;
UPDATE core.certificacion       t SET entidad_id            = f.oficial FROM _fusion f WHERE t.entidad_id            = f.dup;
UPDATE core.caso                t SET entidad_id            = f.oficial FROM _fusion f WHERE t.entidad_id            = f.dup;
UPDATE core.calificacion_ciudadana t SET entidad_id         = f.oficial FROM _fusion f WHERE t.entidad_id            = f.dup;
UPDATE core.informe_entidad     t SET entidad_id            = f.oficial FROM _fusion f WHERE t.entidad_id            = f.dup;
DELETE FROM core.entidad e USING _fusion f WHERE e.id = f.dup;

-- Alias nuevos (solo si la entidad oficial existe y el alias no está tomado)
INSERT INTO core.entidad_alias (alias, entidad_id, fuente)
SELECT x.alias, o.entidad_id, 'unificacion'
FROM _alias x JOIN core.entidad_alias o ON o.alias = x.oficial
ON CONFLICT (alias) DO NOTHING;

-- No es entidad del Distrito (empresa privada de energía): se conserva para no perder respuestas,
-- pero no cuenta en metas ni tableros.
UPDATE core.entidad SET activa = false WHERE nombre = 'ENEL COLOMBIA';

-- Sectores que llegaron como "No aplica"
UPDATE core.entidad SET sector = 'Movilidad'
 WHERE nombre = 'Metro de Bogotá SA';
UPDATE core.entidad SET sector = 'Gobierno'
 WHERE nombre LIKE 'Fondo de Desarrollo Local de %';
UPDATE core.entidad SET sector = 'Concejo y organismos de control'
 WHERE nombre IN ('Concejo de Bogotá', 'Personería de Bogotá');

-- Sigla: primero las conocidas, luego la que viene después de " - " en el nombre oficial
UPDATE core.entidad e SET sigla = s.sigla
FROM (VALUES
  ('Secretaría General Alcaldía Mayor de Bogotá', 'SG'),
  ('Empresa de Acueducto y Alcantarillado de Bogotá ESP', 'EAAB'),
  ('Empresa de Telecomunicaciones de Bogotá S.A. - ETB - ESP', 'ETB'),
  ('Empresa de Transporte del Tercer Milenio Transmilenio S.A.', 'TMSA'),
  ('Secretaría Distrital del Hábitat', 'SDHT'),
  ('Secretaría Distrital de la Mujer', 'SDMujer'),
  ('Metro de Bogotá SA', 'EMB'),
  ('Terminal de Transportes S.A.', 'TTSA'),
  ('Capital Salud EPS-S', 'Capital Salud')
) AS s(nombre, sigla)
WHERE e.nombre = s.nombre AND e.sigla IS NULL;
UPDATE core.entidad
   SET sigla = substring(nombre FROM ' - ([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑ]+)$')
 WHERE sigla IS NULL AND nombre ~ ' - [A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑ]+$';

COMMIT;
