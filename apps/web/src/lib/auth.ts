import "server-only";

import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { rows } from "@/lib/db";
import { PRIORIDAD, type Rol } from "@/lib/roles";

const scrypt = promisify(scryptCb) as (clave: string, salt: Buffer, largo: number) => Promise<Buffer>;

export const COOKIE = "confia_sesion";
const DURACION_HORAS = 12; // una jornada laboral

export type Usuario = {
  id: string;
  nombre: string;
  rol: Rol;
  entidad: string | null;
  entidadId: number | null;
  canal: string | null;
};

// ---------- Contraseñas ----------
export async function hashClave(clave: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(clave, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

async function claveCorrecta(clave: string, guardada: string): Promise<boolean> {
  const [algo, salt, hash] = guardada.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const esperado = Buffer.from(hash, "base64");
  const calculado = await scrypt(clave, Buffer.from(salt, "base64"), esperado.length);
  return timingSafeEqual(esperado, calculado);
}

// ---------- Sesiones ----------
const sha256 = (t: string) => createHash("sha256").update(t).digest();

/** Rol principal de una persona (si tiene varios, el de mayor alcance). Null si no tiene ninguno. */
export async function rolDe(personaId: string): Promise<Rol | null> {
  const r = await rows<{ rol: Rol }>(`SELECT DISTINCT rol FROM core.rol_usuario WHERE persona_id = $1`, [personaId]);
  const roles = new Set(r.map((x) => x.rol));
  return PRIORIDAD.find((p) => roles.has(p)) ?? null;
}

/** Crea la sesión y fija la cookie. Solo en Server Actions o Route Handlers. */
export async function iniciarSesion(personaId: string, rol: Rol, metodo: "clave" | "microsoft") {
  const token = randomBytes(32).toString("base64url");
  await rows(
    `INSERT INTO core.sesion_acceso (token_hash, persona_id, rol, metodo, expira_en)
     VALUES ($1, $2, $3, $4, now() + make_interval(hours => $5))`,
    [sha256(token), personaId, rol, metodo, DURACION_HORAS],
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACION_HORAS * 3600,
  });
}

export async function cerrarSesion() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await rows(`DELETE FROM core.sesion_acceso WHERE token_hash = $1`, [sha256(token)]);
  jar.delete(COOKIE);
}

/** El usuario de la petición actual, o null si no hay sesión válida. */
export async function usuarioActual(): Promise<Usuario | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [u] = await rows<Usuario>(
    `SELECT p.id, p.nombre_mostrar AS nombre, s.rol,
            e.nombre AS entidad, e.id AS "entidadId", v.canal
     FROM core.sesion_acceso s
     JOIN core.persona p ON p.id = s.persona_id
     LEFT JOIN LATERAL (
       SELECT entidad_id, canal FROM core.vinculacion
       WHERE persona_id = p.id AND hasta IS NULL ORDER BY desde DESC LIMIT 1) v ON true
     -- Alcance del rol (el enlace ve su entidad aunque no atienda a la ciudadanía)
     LEFT JOIN LATERAL (
       SELECT entidad_id FROM core.rol_usuario
       WHERE persona_id = p.id AND rol = s.rol AND entidad_id IS NOT NULL LIMIT 1) r ON true
     LEFT JOIN core.entidad e ON e.id = CASE WHEN s.rol = 'enlace_entidad' THEN coalesce(r.entidad_id, v.entidad_id)
                                             ELSE coalesce(v.entidad_id, r.entidad_id) END
     WHERE s.token_hash = $1 AND s.expira_en > now() AND p.anonimizado_en IS NULL`,
    [sha256(token)],
  );
  return u ?? null;
}

/** Para páginas: exige sesión y uno de los roles; si no, redirige. */
export async function requerirUsuario(roles: Rol[]): Promise<Usuario> {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  if (!roles.includes(u.rol)) redirect("/?sin_acceso=1");
  return u;
}

/** Para Route Handlers: devuelve el usuario o una respuesta 401/403. */
export async function usuarioApi(roles: Rol[]): Promise<Usuario | Response> {
  const u = await usuarioActual();
  if (!u) return Response.json({ error: "Inicia sesión" }, { status: 401 });
  if (!roles.includes(u.rol)) return Response.json({ error: "No tienes permiso para esto" }, { status: 403 });
  return u;
}

// ---------- Ingreso con usuario y contraseña ----------
export async function verificarCredenciales(usuario: string, clave: string): Promise<{ personaId: string; rol: Rol } | null> {
  const [c] = await rows<{ persona_id: string; clave_hash: string }>(
    `SELECT c.persona_id, c.clave_hash FROM core.credencial c
     JOIN core.persona p ON p.id = c.persona_id
     WHERE c.usuario = lower($1) AND p.anonimizado_en IS NULL`,
    [usuario.trim()],
  );
  // Mismo trabajo aunque el usuario no exista, para no revelar qué usuarios existen por el tiempo de respuesta.
  const ok = await claveCorrecta(clave, c?.clave_hash ?? "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==");
  if (!c || !ok) return null;
  const rol = await rolDe(c.persona_id);
  return rol ? { personaId: c.persona_id, rol } : null;
}
