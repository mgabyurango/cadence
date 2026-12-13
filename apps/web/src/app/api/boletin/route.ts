import { usuarioApi } from "@/lib/auth";
import { generarBoletin } from "@/lib/boletin";
import { ROLES } from "@/lib/roles";

// POST /api/boletin → Lucero redacta un borrador del boletín para todas las entidades
export async function POST() {
  const u = await usuarioApi(ROLES.secretaria);
  if (u instanceof Response) return u;
  try {
    return Response.json(await generarBoletin(u.id));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudo generar el boletín" }, { status: 502 });
  }
}
