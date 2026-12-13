import { createHash } from "node:crypto";
import { rows } from "@/lib/db";

/**
 * TEMPORAL (demo): no hay login todavía. Estas funciones devuelven personas de demostración
 * (correo @demo.confia). En producción se reemplazan por la sesión de Microsoft Entra ID.
 * La simulación del piloto (Persona 1) debe usar los mismos correos para que la historia cuadre.
 */
export type Persona = { id: string; nombre: string; entidad: string | null; canal: string | null };

const SERVIDOR_DEMO = process.env.DEMO_SERVIDOR_CORREO ?? "daniela@demo.confia";
const REVISOR_DEMO = process.env.DEMO_REVISOR_CORREO ?? "equipo@demo.confia";

async function personaDemo(correo: string, nombre: string): Promise<Persona> {
  const hash = createHash("sha256").update(`demo:${correo}`).digest();
  const [p] = await rows<{ id: string; nombre: string }>(
    `INSERT INTO core.persona (documento_hash, nombre_mostrar, correo)
     VALUES ($1, $2, $3)
     ON CONFLICT (documento_hash) DO UPDATE SET correo = EXCLUDED.correo
     RETURNING id, nombre_mostrar AS nombre`,
    [hash, nombre, correo],
  );
  const [v] = await rows<{ entidad: string; canal: string }>(
    `SELECT e.nombre AS entidad, v.canal
     FROM core.vinculacion v JOIN core.entidad e ON e.id = v.entidad_id
     WHERE v.persona_id = $1 AND v.hasta IS NULL
     ORDER BY v.desde DESC LIMIT 1`,
    [p.id],
  );
  return { id: p.id, nombre: p.nombre, entidad: v?.entidad ?? null, canal: v?.canal ?? null };
}

/** El servidor que usa la app. */
export function servidorActual() {
  return personaDemo(SERVIDOR_DEMO, "Daniela (demo)");
}

/** Quien revisa casos (equipo central o enlace de entidad). */
export function revisorActual() {
  return personaDemo(REVISOR_DEMO, "Equipo central (demo)");
}
