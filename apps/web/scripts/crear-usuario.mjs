#!/usr/bin/env node
// Crea o actualiza un usuario de Confía (persona + rol + usuario/contraseña).
//
//   node scripts/crear-usuario.mjs --usuario daniela --nombre "Daniela Rojas" --rol servidor \
//        [--correo daniela@entidad.gov.co] [--entidad-id 12 | --entidad "Secretaría Distrital de Hacienda - SDH"]
//        [--canal presencial] [--clave ...]
//
// Roles: servidor (funcionario), enlace_entidad, equipo_central (Secretaría General), admin.
// Si no pasas --clave, se genera una y se muestra una sola vez.
// El --correo sirve para entrar también con Microsoft (debe ser el correo institucional).
import { createHash, randomBytes, scrypt as scryptCb } from "node:crypto";
import { parseArgs, promisify } from "node:util";
import pg from "pg";

const scrypt = promisify(scryptCb);
const ROLES = ["servidor", "enlace_entidad", "equipo_central", "admin"];
const CANALES = ["presencial", "telefonico", "virtual", "territorial", "backoffice"];

const { values: a } = parseArgs({
  options: {
    usuario: { type: "string" },
    nombre: { type: "string" },
    rol: { type: "string" },
    clave: { type: "string" },
    correo: { type: "string" },
    "entidad-id": { type: "string" },
    entidad: { type: "string" },
    canal: { type: "string", default: "presencial" },
    demo: { type: "boolean", default: false }, // usuarios de demo: permite claves cortas (p. ej. igual al usuario)
  },
});

function salir(msg) {
  console.error(msg);
  process.exit(1);
}
if (!a.usuario || !a.nombre || !a.rol) salir("Faltan --usuario, --nombre y --rol");
if (!ROLES.includes(a.rol)) salir(`--rol debe ser uno de: ${ROLES.join(", ")}`);
if (!CANALES.includes(a.canal)) salir(`--canal debe ser uno de: ${CANALES.join(", ")}`);
const usuario = a.usuario.trim().toLowerCase();
const clave = a.clave ?? randomBytes(9).toString("base64url");
if (clave.length < 8 && !a.demo) salir("La contraseña debe tener al menos 8 caracteres (usuarios de demo: --demo)");

const salt = randomBytes(16);
const hash = await scrypt(clave, salt, 64);
const claveHash = `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
// Sin documento real todavía: identificador estable derivado del usuario. Al cargar la nómina se reemplaza.
const documentoHash = createHash("sha256").update(`usuario:${usuario}`).digest();

const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://confia:confia@localhost:5432/confia" });
await db.connect();
try {
  await db.query("BEGIN");
  const existente = await db.query("SELECT persona_id FROM core.credencial WHERE usuario = $1", [usuario]);
  let personaId = existente.rows[0]?.persona_id;
  if (!personaId && a.correo) {
    // Persona ya cargada (por la nómina o la simulación) con ese correo: se le da acceso.
    const porCorreo = await db.query("SELECT id FROM core.persona WHERE lower(correo) = lower($1) LIMIT 1", [a.correo]);
    personaId = porCorreo.rows[0]?.id;
  }
  if (personaId) {
    await db.query("UPDATE core.persona SET nombre_mostrar = $2, correo = coalesce($3, correo) WHERE id = $1", [personaId, a.nombre, a.correo ?? null]);
  } else {
    const r = await db.query(
      `INSERT INTO core.persona (documento_hash, nombre_mostrar, correo) VALUES ($1, $2, $3)
       ON CONFLICT (documento_hash) DO UPDATE SET nombre_mostrar = EXCLUDED.nombre_mostrar
       RETURNING id`,
      [documentoHash, a.nombre, a.correo ?? null],
    );
    personaId = r.rows[0].id;
  }
  await db.query(
    `INSERT INTO core.credencial (persona_id, usuario, clave_hash) VALUES ($1, $2, $3)
     ON CONFLICT (persona_id) DO UPDATE SET usuario = EXCLUDED.usuario, clave_hash = EXCLUDED.clave_hash, actualizado_en = now()`,
    [personaId, usuario, claveHash],
  );
  let entidadId = a["entidad-id"] ? Number(a["entidad-id"]) : null;
  if (!entidadId && a.entidad) {
    // Por nombre (o alias de las encuestas). Los ids cambian según el orden de carga; el nombre no.
    const e = await db.query(
      `SELECT id FROM core.entidad WHERE nombre = $1
       UNION SELECT entidad_id FROM core.entidad_alias WHERE alias = $1 LIMIT 1`,
      [a.entidad],
    );
    entidadId = e.rows[0]?.id ?? null;
    if (!entidadId) console.warn(`⚠ No encontré la entidad "${a.entidad}" (¿ya corriste etl/cargar_encuestas.py?). Se crea sin entidad.`);
  }
  await db.query("DELETE FROM core.rol_usuario WHERE persona_id = $1 AND rol = $2", [personaId, a.rol]);
  await db.query("INSERT INTO core.rol_usuario (persona_id, rol, entidad_id) VALUES ($1, $2, $3)", [personaId, a.rol, entidadId]);
  if (entidadId && a.rol === "servidor") {
    await db.query("UPDATE core.vinculacion SET hasta = current_date WHERE persona_id = $1 AND hasta IS NULL", [personaId]);
    await db.query(
      `INSERT INTO core.vinculacion (persona_id, entidad_id, tipo, canal, desde, fuente)
       VALUES ($1, $2, 'servidor_publico', $3, current_date, 'enlace')`,
      [personaId, entidadId, a.canal],
    );
  }
  await db.query("COMMIT");
  console.log(`✔ ${a.nombre} · usuario: ${usuario} · rol: ${a.rol}${a.clave ? "" : ` · contraseña: ${clave}`}`);
} catch (e) {
  await db.query("ROLLBACK");
  salir(`Error: ${e.message}`);
} finally {
  await db.end();
}
