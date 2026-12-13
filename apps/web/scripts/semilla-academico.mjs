// Genera db/seed/003_academico.sql desde la especificación v2 (src/lib/academico/diagnostico_confianza_v2.json).
// Uso: node scripts/semilla-academico.mjs   (desde apps/web). Idempotente: ON CONFLICT DO UPDATE / DO NOTHING.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const raiz = (p) => fileURLToPath(new URL(p, import.meta.url));
const espec = JSON.parse(readFileSync(raiz("../src/lib/academico/diagnostico_confianza_v2.json"), "utf8"));

const q = (v) => (v === null || v === undefined ? "NULL" : `'${String(v).replaceAll("'", "''")}'`);
const arr = (xs) => `ARRAY[${xs.map(q).join(",")}]::text[]`;
const json = (o) => `${q(JSON.stringify(o))}::jsonb`;
const categoria = (f) => (f.startsWith("TEC") ? "tecnica" : f.startsWith("SOC") ? "socioemocional" : "estrategica");

const PROPUESTA = [{ documento: "Especificación v2 (propuesta del equipo)", ubicacion: "docs/academico/prompt_maestro_confianza_v2.md §4", verificado: false }];

// Fundamentos de la Confianza (§4). Propuesta: pendiente validación EHS.
const fundamentos = [
  ["F-TEC-01", "Conoce tu Distrito", "TEC-01", [], "Estructura, entidades, competencias y oferta distrital. Primer curso: nivela al grupo."],
  ["F-TEC-02", "Bogotá al alcance de todos", "TEC-02", ["TEC-05"], "Red CADE, Línea 195, canales, portales y consulta."],
  ["F-TEC-03", "Orientar también es servir", "TEC-01", ["TEC-02", "TEC-04"], "Necesidades, direccionamiento, búsqueda, lenguaje claro y límites del rol."],
  ["F-TEC-04", "Fundamentos del servicio público", "TEC-06", ["TEC-02", "TEC-03"], "Derechos, principios, protocolos, peticiones y protección de datos."],
  ["F-EST-01", "Cada ciudadano es diferente", "EST-01", [], "Atención diferencial, accesibilidad, género, diversidad e interseccionalidad."],
  ["F-EST-02", "Cada situación requiere una respuesta", "EST-02", ["EST-03"], "Conflictos, crisis, imprevistos, protocolos y límites."],
  ["F-EST-03", "Cada encuentro construye confianza", "EST-04", ["EST-07", "EST-01", "EST-03"], "Vocación, adaptación al canal, expectativas, articulación y soluciones."],
  ["F-SOC-01", "Cuidarme para cuidar", "SOC-01", ["SOC-02", "SOC-03"], "Autoconocimiento, detonantes, regulación, autocuidado y plan personal. Taller presencial de 90 minutos."],
  ["F-SOC-02", "Conectar para cuidar", "SOC-04", ["SOC-05", "SOC-06"], "Empatía, escucha, comunicación asertiva, contención, juego de roles y límites. Taller presencial de 90 minutos."],
];

const L = [];
L.push("-- GENERADO por apps/web/scripts/semilla-academico.mjs desde la especificación v2. No editar a mano.");
L.push("-- Todo es PROPUESTA del equipo, no oferta oficial. El catálogo complementario es sintético (sintetico = true).");
L.push("BEGIN;");

L.push("-- Familias (19)");
for (const [id, nombre] of Object.entries(espec.families))
  L.push(`INSERT INTO academico.familia (id, categoria, nombre) VALUES (${q(id)}, ${q(categoria(id))}, ${q(nombre)}) ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria;`);

L.push("-- Fundamentos de la Confianza (9)");
for (const [id, nombre, fam, sec, contenidos] of fundamentos) {
  const taller = id.startsWith("F-SOC");
  L.push(
    `INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, secundarias, formato, modalidades, metodologia, ua, contenidos, duracion_min, criterio_aprobacion, fuentes, estado)
     VALUES (${q(id)}, ${q(nombre)}, 'fundamentos', ${q(categoria(fam))}, ${q(fam)}, ${arr(sec)}, ${q(taller ? "taller" : "gamificada")},
             ${arr(taller ? ["presencial"] : ["virtual_asincronica"])}, ${q(taller ? "taller_experiencial" : "gamificacion_casos")}, 0, ${q(contenidos)},
             ${taller ? 90 : "NULL"}, ${q(taller ? "Asistencia verificada y práctica satisfactoria con rúbrica aprobada por EHS" : "80 % en la evaluación, con retroalimentación y reintentos")},
             ${json(PROPUESTA)}, 'publicado')
     ON CONFLICT (id) DO NOTHING;`,
  );
}

L.push("-- Catálogo complementario SINTÉTICO de prueba (38 cursos + 2 experiencias inspiradoras)");
for (const c of espec.fixture_catalog) {
  const insp = !!c.inspiration;
  L.push(
    `INSERT INTO academico.curso (id, nombre, programa, categoria, familia_id, formato, modalidades, metodologia, ua, inspiracion, criterio_aprobacion, fuentes, estado, sintetico)
     VALUES (${q(c.id)}, ${q(c.name)}, ${q(insp ? "miercoles" : "cultivando")}, ${c.family ? q(categoria(c.family)) : "NULL"}, ${q(c.family)}, ${q(c.format)},
             ${arr(c.format === "taller" ? ["presencial"] : insp ? ["presencial", "virtual_sincronica"] : ["virtual_asincronica"])},
             ${q(c.format === "taller" ? "taller_experiencial" : insp ? "historias" : "gamificacion_casos")}, ${c.ua}, ${insp},
             ${q(insp ? "Reflexión evaluable después de la experiencia" : "Aprobar los escenarios del curso")}, ${json([{ documento: "Catálogo sintético de prueba (JSON v2)", ubicacion: "fixture_catalog", verificado: false }])},
             ${c.available ? "'publicado'" : "'borrador'"}, true)
     ON CONFLICT (id) DO NOTHING;`,
  );
}

L.push("-- Versión del diagnóstico (activa)");
const banco = { version: espec.version, families: espec.families, questions: espec.questions, reflection_options: espec.reflection_options, motivation_questions: espec.motivation_questions, motivation_options: espec.motivation_options, role_mapping: espec.role_mapping };
L.push(`INSERT INTO academico.diagnostico_version (id, banco, activa, nota) VALUES (${q(espec.version)}, ${json(banco)}, true, 'Textos operativos, no preguntas oficiales. Validar con EHS y piloto.') ON CONFLICT (id) DO UPDATE SET banco = EXCLUDED.banco;`);
L.push("COMMIT;");

writeFileSync(raiz("../../../db/seed/003_academico.sql"), L.join("\n") + "\n");
console.log("ok  db/seed/003_academico.sql");
