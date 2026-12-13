import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requerirUsuario } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

export const instant = false;

/** El enlace va a su entidad; la Secretaría, a la tabla de todas las entidades. */
export default async function Page() {
  await connection();
  const u = await requerirUsuario(ROLES.entidad);
  redirect(u.rol === "enlace_entidad" && u.entidadId ? `/entidad/${u.entidadId}` : "/secretaria#entidades");
}
